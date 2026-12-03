import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { Asiento, Bloqueo } from '../../../shared/contratos.ts';
import { ErrorPublico } from '../http/errores.ts';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { exigirSalidaElegible } from '../vuelos/elegibilidad.ts';
import { crearCola } from './cola.ts';

const diezMinutos = 600_000;
export type AvisoInicioPago = { sesion: string; vueloId: string; asientoId: string };
export type PublicarAsiento = (asiento: Asiento) => void;
export type BloqueoPersistido = {
  bloqueo_id: string;
  vuelo_id: string;
  asiento_id: string;
  sesion_titular_id: string;
  vence_en: Date;
  vence_inactividad_en: Date | null;
  estado: 'activo' | 'liberado' | 'consumido';
};

export async function tomarAsiento(cliente: PoolClient, vueloId: string, asientoId: string) {
  const { rows } = await cliente.query<{ salida: Date }>(`
    SELECT v.salida FROM asientos a JOIN vuelos v USING (vuelo_id)
    WHERE a.vuelo_id = $1 AND a.asiento_id = $2 FOR UPDATE OF a
  `, [vueloId, asientoId]);
  if (!rows[0]) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
  return rows[0];
}

export function plazos(bloqueo: BloqueoPersistido) {
  return {
    venceEn: bloqueo.vence_en.toISOString(),
    venceInactividadEn: bloqueo.vence_inactividad_en?.toISOString() ?? null,
  };
}

export function bloqueoPublico(bloqueo: BloqueoPersistido): Bloqueo {
  return {
    bloqueoId: bloqueo.bloqueo_id,
    vueloId: bloqueo.vuelo_id,
    asientoId: bloqueo.asiento_id,
    estado: 'bloqueado',
    ...plazos(bloqueo),
  };
}

export function servicioDeBloqueos({
  pool, ahora, inactividadMaximaMs, alRegistrarInicioDePago,
  publicar = () => {},
  actualizarPlazos = () => {},
}: {
  pool: Pool;
  ahora: Reloj;
  inactividadMaximaMs: number | null;
  alRegistrarInicioDePago?: (aviso: AvisoInicioPago) => void | Promise<void>;
  publicar?: PublicarAsiento;
  actualizarPlazos?: () => void;
}) {
  const enOrden = crearCola();

  return function iniciarPago(sesion: string, vueloId: string, asientoId: string) {
    return enOrden(vueloId, asientoId, () => alRegistrarInicioDePago?.({ sesion, vueloId, asientoId }), async () => {
      const bloqueo = await enTransaccion(pool, async (cliente) => {
        const vuelo = await tomarAsiento(cliente, vueloId, asientoId);
        const instante = ahora();
        exigirSalidaElegible(vuelo.salida, instante);
        const ocupados = await cliente.query('SELECT 1 FROM reservas WHERE vuelo_id=$1 AND asiento_id=$2', [vueloId, asientoId]);
        if (ocupados.rowCount) throw new ErrorPublico('ASIENTO_NO_DISPONIBLE', { asientoId, estado: 'ocupado' });
        const pendientes = await cliente.query<{ vigente: boolean }>(`
          SELECT LEAST(vence_en, vence_inactividad_en) > $3 AS vigente FROM bloqueos
          WHERE vuelo_id=$1 AND asiento_id=$2 AND estado='activo'
        `, [vueloId, asientoId, new Date(instante)]);
        if (pendientes.rows[0]?.vigente) throw new ErrorPublico('ASIENTO_NO_DISPONIBLE', { asientoId, estado: 'bloqueado' });
        if (pendientes.rowCount) {
          await cliente.query(`
            UPDATE bloqueos SET estado='liberado', finalizado_en=$3
            WHERE vuelo_id=$1 AND asiento_id=$2 AND estado='activo'
          `, [vueloId, asientoId, new Date(instante)]);
        }
        const { rows } = await cliente.query<BloqueoPersistido>(`
          INSERT INTO bloqueos (bloqueo_id, vuelo_id, asiento_id, sesion_titular_id,
            concedido_en, vence_en, ultima_edicion_en, vence_inactividad_en, estado)
          VALUES ($1,$2,$3,$4,$5,$6,$5,$7,'activo') RETURNING *
        `, [
          randomUUID(), vueloId, asientoId, sesion, new Date(instante), new Date(instante + diezMinutos),
          inactividadMaximaMs === null ? null : new Date(instante + inactividadMaximaMs),
        ]);
        return bloqueoPublico(rows[0]);
      });
      publicar({ vueloId, asientoId, estado: 'bloqueado' });
      actualizarPlazos();
      return bloqueo;
    });
  };
}

export async function leerBloqueoTitular(cliente: Pool | PoolClient, bloqueoId: string, sesion: string) {
  const { rows } = await cliente.query<BloqueoPersistido>(
    'SELECT * FROM bloqueos WHERE bloqueo_id=$1 AND sesion_titular_id=$2', [bloqueoId, sesion],
  );
  if (!rows[0]) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
  return rows[0];
}
