import type { Pool } from 'pg';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { tomarAsiento } from './servicio.ts';
import type { BloqueoPersistido, PublicarAsiento } from './servicio.ts';

type Limites = { bloqueoId: string; venceEn: number; venceInactividadEn?: number | null };

export function puedeLiberarPorVencimiento(bloqueo: Limites, bloqueoId: string, instante: number) {
  return bloqueo.bloqueoId === bloqueoId
    && instante >= Math.min(bloqueo.venceEn, bloqueo.venceInactividadEn ?? Infinity);
}

export function vencido(bloqueo: BloqueoPersistido, instante: number) {
  return puedeLiberarPorVencimiento({
    bloqueoId: bloqueo.bloqueo_id,
    venceEn: bloqueo.vence_en.getTime(),
    venceInactividadEn: bloqueo.vence_inactividad_en?.getTime(),
  }, bloqueo.bloqueo_id, instante);
}

export async function liberarVencido(pool: Pool, ahora: Reloj, bloqueoId: string, publicar: PublicarAsiento) {
  const asiento = await enTransaccion(pool, async (cliente) => {
    const { rows } = await cliente.query<BloqueoPersistido>(
      "SELECT * FROM bloqueos WHERE bloqueo_id=$1 AND estado='activo' AND conjunto_id IS NULL", [bloqueoId],
    );
    const objetivo = rows[0];
    if (!objetivo) return null;
    const { vuelo_id: vueloId, asiento_id: asientoId } = objetivo;
    await tomarAsiento(cliente, vueloId, asientoId);
    const { rows: vigentes } = await cliente.query<BloqueoPersistido>(
      "SELECT * FROM bloqueos WHERE vuelo_id=$1 AND asiento_id=$2 AND estado='activo'", [vueloId, asientoId],
    );
    const actual = vigentes[0];
    const instante = ahora();
    if (actual?.bloqueo_id !== bloqueoId || !vencido(actual, instante)) return null;
    await cliente.query("UPDATE bloqueos SET estado='liberado', finalizado_en=$2 WHERE bloqueo_id=$1", [bloqueoId, new Date(instante)]);
    return { vueloId, asientoId, estado: 'disponible' as const };
  });
  if (asiento) publicar(asiento);
}
