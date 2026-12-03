import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { Asignacion, ResumenViaje } from '../../../shared/contratos.ts';
import { ErrorPublico, identificador } from '../http/errores.ts';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { exigirSalidaElegible } from '../vuelos/elegibilidad.ts';
import type { crearAdmision } from './cola.ts';
import { tomarMiembros } from './expiracion-conjunto.ts';
import { leerItinerario, publicarItinerario } from './itinerario.ts';
import { ConjuntoVencido, concederPlaza, diezMinutos, plazos, tomarAsiento } from './servicio.ts';
import type { PublicarAsiento } from './servicio.ts';

export type Grupo = {
  id: string; estado: 'activo' | 'liberado' | 'consumido';
  vence_en: Date; vence_inactividad_en: Date | null;
};
type Viaje = Awaited<ReturnType<typeof leerItinerario>>;

function entradaInvalida() {
  return new ErrorPublico('ENTRADA_INVALIDA', { campos: ['asignaciones'] });
}

export function validarAsignaciones(entrada: unknown): Asignacion[] {
  if (!Array.isArray(entrada) || !entrada.length || entrada.length > 200) throw entradaInvalida();
  return entrada.map((plaza) => {
    if (!Number.isInteger(plaza?.pasajeroOrden) || plaza.pasajeroOrden < 1) throw entradaInvalida();
    return { pasajeroOrden: plaza.pasajeroOrden, vueloId: identificador(plaza.vueloId, 'vueloId'),
      asientoId: identificador(plaza.asientoId, 'asientoId') };
  });
}

function ordenPlazas(a: Asignacion, b: Asignacion) {
  if (a.vueloId !== b.vueloId) return a.vueloId < b.vueloId ? -1 : 1;
  return a.asientoId < b.asientoId ? -1 : a.asientoId === b.asientoId ? 0 : 1;
}

export async function leerGrupo(cliente: PoolClient, id: string) {
  const { rows: [grupo] } = await cliente.query<Grupo>(`
    SELECT id, estado, vence_en, vence_inactividad_en FROM conjuntos_bloqueo
    WHERE itinerario_id=$1 AND estado IN ('activo','consumido')
  `, [id]);
  if (!grupo) throw new ErrorPublico('BLOQUEO_NO_VIGENTE');
  return grupo;
}

export function exigirGrupoVigente(grupo: Grupo, instante: number) {
  if (grupo.estado !== 'activo' || Math.min(grupo.vence_en.getTime(), grupo.vence_inactividad_en?.getTime() ?? Infinity) <= instante) {
    throw new ErrorPublico('BLOQUEO_NO_VIGENTE');
  }
}

export async function comprobarVuelos(cliente: PoolClient, viaje: Viaje, ahora: Reloj, verificar?: () => Promise<unknown>) {
  const tramos = [viaje.idaId, viaje.regresoId].filter(Boolean);
  const { rows: vuelos } = await cliente.query<{ salida: Date; estado: string }>(`
    SELECT salida, estado FROM vuelos WHERE vuelo_id=ANY($1::text[]) ORDER BY vuelo_id FOR SHARE
  `, [tramos]);
  await verificar?.();
  const instante = ahora();
  for (const vuelo of vuelos) {
    exigirSalidaElegible(vuelo.salida, instante);
    if (vuelo.estado !== 'programado' && vuelo.estado !== 'retrasado') throw new ErrorPublico('VUELO_NO_ELEGIBLE');
  }
  return instante;
}

export async function resumenGrupo(cliente: PoolClient, viaje: Viaje, grupo: Grupo): Promise<ResumenViaje> {
  const borrador = await publicarItinerario(cliente, viaje);
  const { rows: asignaciones } = await cliente.query<Asignacion>(`
    SELECT pasajero_orden AS "pasajeroOrden", vuelo_id AS "vueloId", asiento_id AS "asientoId"
    FROM asignaciones WHERE conjunto_id=$1 ORDER BY pasajero_orden, vuelo_id
  `, [grupo.id]);
  return {
    ...plazos(grupo), asignaciones, tramos: borrador.tramos,
    totalCOP: borrador.tramos.reduce((suma, vuelo) => suma + vuelo.tarifa.monto * viaje.cantidadPasajeros, 0),
  };
}

export function servicioConjuntos({ pool, ahora, admitir, publicar, actualizarPlazos, inactividadMaximaMs, liberarGrupo }: {
  pool: Pool; ahora: Reloj; admitir: ReturnType<typeof crearAdmision>; publicar: PublicarAsiento;
  actualizarPlazos: () => void; inactividadMaximaMs: number | null; liberarGrupo: (id: string) => Promise<void>;
}) {
  return {
    iniciar(id: string, sesion: string, asignaciones: Asignacion[]) {
      return admitir({ sesion, vueloId: asignaciones[0].vueloId, asientoId: asignaciones[0].asientoId }, async () => {
        const plazas = asignaciones.toSorted(ordenPlazas);
        const conceder = () => enTransaccion(pool, async (cliente) => {
          const viaje = await leerItinerario(cliente, id, sesion, ahora(), true);
          if (viaje.estado !== 'borrador') throw new ErrorPublico('BLOQUEO_NO_VIGENTE');
          const { rows: [conteo] } = await cliente.query<{ cantidad: number; documentos: number }>(`
            SELECT count(*)::int AS cantidad, count(DISTINCT documento_demo)::int AS documentos
            FROM pasajeros WHERE itinerario_id=$1
          `, [id]);
          if (conteo.documentos !== conteo.cantidad) throw new ErrorPublico('DOCUMENTO_DUPLICADO');
          const tramos = new Set([viaje.idaId, viaje.regresoId].filter(Boolean));
          if (conteo.cantidad !== viaje.cantidadPasajeros || plazas.length !== tramos.size * conteo.cantidad ||
              plazas.some((p) => p.pasajeroOrden > conteo.cantidad || !tramos.has(p.vueloId)) ||
              new Set(plazas.map((p) => p.pasajeroOrden + '/' + p.vueloId)).size !== plazas.length ||
              new Set(plazas.map((p) => p.vueloId + '/' + p.asientoId)).size !== plazas.length) throw entradaInvalida();
          for (const p of plazas) await tomarAsiento(cliente, p.vueloId, p.asientoId);
          const instante = await comprobarVuelos(cliente, viaje, ahora);
          const grupoId = randomUUID();
          const alta = await cliente.query<Grupo>(`
            INSERT INTO conjuntos_bloqueo VALUES ($1,$2,$3,$4,$5,$4,$6,'activo') RETURNING *
          `, [grupoId, id, sesion, new Date(instante), new Date(instante + diezMinutos),
            inactividadMaximaMs === null ? null : new Date(instante + inactividadMaximaMs)]);
          for (const plaza of plazas) {
            const bloqueo = await concederPlaza(cliente, { ...plaza, sesion }, instante, inactividadMaximaMs, grupoId);
            await cliente.query('INSERT INTO asignaciones VALUES ($1,$2,$3,$4,$5,$6)',
              [grupoId, id, plaza.pasajeroOrden, plaza.vueloId, plaza.asientoId, bloqueo.bloqueo_id]);
          }
          await cliente.query("UPDATE itinerarios SET estado='bloqueado', actualizado_en=$2 WHERE id=$1", [id, new Date(instante)]);
          return resumenGrupo(cliente, viaje, alta.rows[0]);
        });
        const vencidos = new Set<string>();
        for (;;) {
          try {
            const resumen = await conceder();
            for (const { vueloId, asientoId } of plazas) publicar({ vueloId, asientoId, estado: 'bloqueado' });
            actualizarPlazos();
            return resumen;
          } catch (error) {
            if (!(error instanceof ConjuntoVencido) || vencidos.has(error.grupoId)) throw error;
            vencidos.add(error.grupoId);
            await liberarGrupo(error.grupoId);
          }
        }
      });
    },
    async continuar(id: string, sesion: string) {
      return enTransaccion(pool, async (cliente) => {
        const viaje = await leerItinerario(cliente, id, sesion, ahora(), true);
        const grupo = await leerGrupo(cliente, id);
        const instante = await comprobarVuelos(cliente, viaje, ahora);
        exigirGrupoVigente(grupo, instante);
        return resumenGrupo(cliente, viaje, grupo);
      });
    },
    async editar(id: string, sesion: string) {
      const limites = await enTransaccion(pool, async (cliente) => {
        const viaje = await leerItinerario(cliente, id, sesion, ahora(), true);
        const grupo = await leerGrupo(cliente, id);
        await tomarMiembros(cliente, grupo.id);
        const instante = await comprobarVuelos(cliente, viaje, ahora);
        exigirGrupoVigente(grupo, instante);
        const { rows: [vigente] } = await cliente.query<Grupo>(`
          UPDATE conjuntos_bloqueo SET ultima_edicion_en=GREATEST(ultima_edicion_en,$2),
            vence_inactividad_en=vence_inactividad_en+(GREATEST(ultima_edicion_en,$2)-ultima_edicion_en)
          WHERE id=$1 RETURNING *
        `, [grupo.id, new Date(instante)]);
        await cliente.query(`
          UPDATE bloqueos b SET ultima_edicion_en=c.ultima_edicion_en, vence_inactividad_en=c.vence_inactividad_en
          FROM conjuntos_bloqueo c WHERE c.id=$1 AND b.conjunto_id=c.id AND b.estado='activo'
        `, [grupo.id]);
        return plazos(vigente);
      });
      actualizarPlazos();
      return limites;
    },
  };
}
