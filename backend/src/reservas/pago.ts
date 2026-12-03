import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { Asignacion, Boleto, ConfirmacionViaje } from '../../../shared/contratos.ts';
import { ErrorPublico } from '../http/errores.ts';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { exigirVueloReservable, leerVueloParaReserva } from '../vuelos/elegibilidad.ts';
import type { VueloReservable } from '../vuelos/elegibilidad.ts';
import { bloqueoPublico, leerBloqueoTitular, tomarAsiento } from './servicio.ts';
import type { BloqueoPersistido, PublicarAsiento } from './servicio.ts';
import { vencido } from './vencimiento.ts';
import { comprobarVuelos, exigirGrupoVigente, leerGrupo, resumenGrupo } from './conjuntos.ts';
import { tomarMiembros } from './expiracion-conjunto.ts';
import { leerItinerario } from './itinerario.ts';

function comprobarBloqueo(bloqueo: BloqueoPersistido, vuelo: VueloReservable, instante: number) {
  exigirVueloReservable(vuelo, instante);
  if (bloqueo.estado !== 'activo' || vencido(bloqueo, instante)) throw new ErrorPublico('BLOQUEO_NO_VIGENTE', { vueloId: bloqueo.vuelo_id });
}

export function servicioDePago(pool: Pool, ahora: Reloj, publicar: PublicarAsiento, actualizarPlazos: () => void) {
  return {
    async continuar(bloqueoId: string, sesion: string) {
      const { rows } = await pool.query<BloqueoPersistido & { salida: Date; estado_vuelo: string }>(`
        SELECT b.*, v.salida, v.estado AS estado_vuelo FROM bloqueos b JOIN vuelos v USING (vuelo_id)
        WHERE b.bloqueo_id=$1 AND b.sesion_titular_id=$2 AND b.conjunto_id IS NULL
      `, [bloqueoId, sesion]);
      const bloqueo = rows[0];
      if (!bloqueo) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
      comprobarBloqueo(bloqueo, { salida: bloqueo.salida, estado: bloqueo.estado_vuelo }, ahora());
      return bloqueoPublico(bloqueo);
    },
    async confirmar(bloqueoId: string, sesion: string): Promise<Boleto> {
      const boleto = await enTransaccion(pool, async (cliente) => {
        const objetivo = await leerBloqueoTitular(cliente, bloqueoId, sesion);
        const { vuelo_id: vueloId, asiento_id: asientoId } = objetivo;
        await tomarAsiento(cliente, vueloId, asientoId);
        const vuelo = await leerVueloParaReserva(cliente, vueloId);
        const actual = await leerBloqueoTitular(cliente, bloqueoId, sesion);
        const instante = ahora();
        comprobarBloqueo(actual, vuelo, instante);
        const codigoReserva = 'RV-' + randomUUID().toUpperCase();
        const confirmadaEn = new Date(instante);
        const { rows: [{ referencia }] } = await cliente.query<{ referencia: string }>(`
          INSERT INTO reservas (codigo_reserva, bloqueo_id, vuelo_id, asiento_id, confirmada_en)
          VALUES ($1,$2,$3,$4,$5)
          RETURNING referencia
        `, [codigoReserva, bloqueoId, vueloId, asientoId, confirmadaEn]);
        await cliente.query("UPDATE bloqueos SET estado='consumido', finalizado_en=$2 WHERE bloqueo_id=$1", [bloqueoId, confirmadaEn]);
        return { codigoReserva, referencia, vueloId, asientoId, estado: 'ocupado' as const };
      });
      const { vueloId, asientoId, estado } = boleto;
      publicar({ vueloId, asientoId, estado });
      actualizarPlazos();
      return boleto;
    },
  };
}

export function servicioPagoViaje(pool: Pool, ahora: Reloj, publicar: PublicarAsiento, actualizarPlazos: () => void) {
  async function leerConfirmacion(cliente: PoolClient, id: string): Promise<ConfirmacionViaje> {
    const { rows: [confirmacion] } = await cliente.query<{ codigoConfirmacion: string; referencia: string; totalCOP: string }>(`
      SELECT codigo_confirmacion AS "codigoConfirmacion", referencia, total_cop AS "totalCOP"
      FROM confirmaciones_viaje WHERE itinerario_id=$1
    `, [id]);
    if (!confirmacion) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
    const { rows: reservas } = await cliente.query<Asignacion & { codigoReserva: string; referencia: string; nombre: string; apellidos: string }>(`
      SELECT r.codigo_reserva AS "codigoReserva", r.referencia, p.nombre, p.apellidos, p.orden AS "pasajeroOrden",
        r.vuelo_id AS "vueloId", r.asiento_id AS "asientoId"
      FROM reservas r JOIN pasajeros p ON (p.itinerario_id,p.orden)=(r.itinerario_id,r.pasajero_orden)
      WHERE r.itinerario_id=$1 ORDER BY p.orden, r.vuelo_id
    `, [id]);
    const boletos = new Map<number, ConfirmacionViaje['boletos'][number]>();
    for (const { codigoReserva, referencia, nombre, apellidos, pasajeroOrden, vueloId, asientoId } of reservas) {
      const boleto = boletos.get(pasajeroOrden) ?? { pasajeroOrden, nombre, apellidos, asignaciones: [] };
      boleto.asignaciones.push({ codigoReserva, referencia, vueloId, asientoId });
      boletos.set(pasajeroOrden, boleto);
    }
    return { codigoConfirmacion: confirmacion.codigoConfirmacion, referencia: confirmacion.referencia, totalCOP: Number(confirmacion.totalCOP),
      boletos: [...boletos.values()] };
  }

  return {
    async leer(id: string, sesion: string) {
      return enTransaccion(pool, async (cliente) => {
        await leerItinerario(cliente, id, sesion, ahora(), true);
        return leerConfirmacion(cliente, id);
      });
    },
    async confirmar(id: string, sesion: string) {
      const resultado = await enTransaccion(pool, async (cliente) => {
        const viaje = await leerItinerario(cliente, id, sesion, ahora(), true);
        if (viaje.estado === 'confirmado') return { nueva: false, cuerpo: await leerConfirmacion(cliente, id) };
        const grupo = await leerGrupo(cliente, id);
        await tomarMiembros(cliente, grupo.id);
        let grupoActual = grupo;
        let bloqueosActivos = 0;
        const instante = await comprobarVuelos(cliente, viaje, ahora, async () => {
          grupoActual = await leerGrupo(cliente, id);
          const { rows: [conteo] } = await cliente.query<{ cantidad: number }>(`
            SELECT count(*)::int AS cantidad FROM bloqueos WHERE conjunto_id=$1 AND estado='activo'
          `, [grupo.id]);
          bloqueosActivos = conteo.cantidad;
        });
        exigirGrupoVigente(grupoActual, instante);
        const resumen = await resumenGrupo(cliente, viaje, grupoActual);
        if (bloqueosActivos !== resumen.asignaciones.length || !bloqueosActivos) throw new ErrorPublico('BLOQUEO_NO_VIGENTE');
        const codigo = 'VJ-' + randomUUID().toUpperCase();
        const fecha = new Date(instante);
        await cliente.query(`
          INSERT INTO confirmaciones_viaje (itinerario_id, codigo_confirmacion, total_cop, confirmada_en)
          VALUES ($1,$2,$3,$4)
        `, [id, codigo, resumen.totalCOP, fecha]);
        const finalizadas = await cliente.query(`
          INSERT INTO reservas (codigo_reserva,bloqueo_id,vuelo_id,asiento_id,confirmada_en,itinerario_id,pasajero_orden)
          SELECT 'RV-' || upper(gen_random_uuid()::text), bloqueo_id, vuelo_id, asiento_id, $2, itinerario_id, pasajero_orden
          FROM asignaciones WHERE conjunto_id=$1
        `, [grupo.id, fecha]);
        if (finalizadas.rowCount !== bloqueosActivos) throw new ErrorPublico('BLOQUEO_NO_VIGENTE');
        await cliente.query("UPDATE bloqueos SET estado='consumido', finalizado_en=$2 WHERE conjunto_id=$1 AND estado='activo'", [grupo.id, fecha]);
        await cliente.query("UPDATE conjuntos_bloqueo SET estado='consumido' WHERE id=$1", [grupo.id]);
        await cliente.query("UPDATE itinerarios SET estado='confirmado', actualizado_en=$2 WHERE id=$1", [id, fecha]);
        await cliente.query('UPDATE pasajeros SET correo_demo=NULL, telefono_demo=NULL WHERE itinerario_id=$1', [id]);
        return { nueva: true, cuerpo: await leerConfirmacion(cliente, id) };
      });
      if (resultado.nueva) {
        for (const boleto of resultado.cuerpo.boletos) {
          for (const { vueloId, asientoId } of boleto.asignaciones) publicar({ vueloId, asientoId, estado: 'ocupado' });
        }
        actualizarPlazos();
      }
      return resultado;
    },
  };
}
