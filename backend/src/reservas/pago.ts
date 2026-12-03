import { randomUUID } from 'node:crypto';
import type { Pool } from 'pg';
import type { Boleto } from '../../../shared/contratos.ts';
import { ErrorPublico } from '../http/errores.ts';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { exigirSalidaElegible } from '../vuelos/elegibilidad.ts';
import { bloqueoPublico, leerBloqueoTitular, tomarAsiento } from './servicio.ts';
import type { BloqueoPersistido, PublicarAsiento } from './servicio.ts';
import { vencido } from './vencimiento.ts';

function comprobarBloqueo(bloqueo: BloqueoPersistido, salida: Date, instante: number) {
  exigirSalidaElegible(salida, instante);
  if (bloqueo.estado !== 'activo' || vencido(bloqueo, instante)) throw new ErrorPublico('BLOQUEO_NO_VIGENTE', { vueloId: bloqueo.vuelo_id });
}

export function servicioDePago(pool: Pool, ahora: Reloj, publicar: PublicarAsiento, actualizarPlazos: () => void) {
  return {
    async continuar(bloqueoId: string, sesion: string) {
      const { rows } = await pool.query<BloqueoPersistido & { salida: Date }>(`
        SELECT b.*, v.salida FROM bloqueos b JOIN vuelos v USING (vuelo_id)
        WHERE b.bloqueo_id=$1 AND b.sesion_titular_id=$2
      `, [bloqueoId, sesion]);
      const bloqueo = rows[0];
      if (!bloqueo) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
      comprobarBloqueo(bloqueo, bloqueo.salida, ahora());
      return bloqueoPublico(bloqueo);
    },
    async confirmar(bloqueoId: string, sesion: string): Promise<Boleto> {
      const boleto = await enTransaccion(pool, async (cliente) => {
        const objetivo = await leerBloqueoTitular(cliente, bloqueoId, sesion);
        const { vuelo_id: vueloId, asiento_id: asientoId } = objetivo;
        const { salida } = await tomarAsiento(cliente, vueloId, asientoId);
        const instante = ahora();
        const actual = await leerBloqueoTitular(cliente, bloqueoId, sesion);
        comprobarBloqueo(actual, salida, instante);
        const codigoReserva = 'RV-' + randomUUID().toUpperCase();
        const confirmadaEn = new Date(instante);
        await cliente.query(`
          INSERT INTO reservas (codigo_reserva, bloqueo_id, vuelo_id, asiento_id, confirmada_en)
          VALUES ($1,$2,$3,$4,$5)
        `, [codigoReserva, bloqueoId, vueloId, asientoId, confirmadaEn]);
        await cliente.query("UPDATE bloqueos SET estado='consumido', finalizado_en=$2 WHERE bloqueo_id=$1", [bloqueoId, confirmadaEn]);
        return { codigoReserva, vueloId, asientoId, estado: 'ocupado' as const };
      });
      const { vueloId, asientoId, estado } = boleto;
      publicar({ vueloId, asientoId, estado });
      actualizarPlazos();
      return boleto;
    },
  };
}
