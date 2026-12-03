import type { Pool, PoolClient } from 'pg';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { tomarAsiento } from './servicio.ts';
import type { PublicarAsiento } from './servicio.ts';
import { plazoBorradorMs } from './itinerario.ts';

export async function tomarMiembros(cliente: PoolClient, grupoId: string) {
  const { rows } = await cliente.query<{ vueloId: string; asientoId: string }>(`
    SELECT vuelo_id AS "vueloId", asiento_id AS "asientoId"
    FROM bloqueos WHERE conjunto_id=$1 ORDER BY vuelo_id COLLATE "C", asiento_id COLLATE "C"
  `, [grupoId]);
  for (const plaza of rows) await tomarAsiento(cliente, plaza.vueloId, plaza.asientoId);
  return rows;
}

export function servicioExpiracionConjunto(pool: Pool, ahora: Reloj, publicar: PublicarAsiento) {
  async function liberar(id: string) {
    const plazas = await enTransaccion(pool, async (cliente) => {
      const { rows: [grupo] } = await cliente.query<{ itinerario_id: string }>(
        'SELECT itinerario_id FROM conjuntos_bloqueo WHERE id=$1', [id],
      );
      if (!grupo) return [];
      await cliente.query('SELECT id FROM itinerarios WHERE id=$1 FOR UPDATE', [grupo.itinerario_id]);
      await tomarMiembros(cliente, id);
      const instante = new Date(ahora());
      const resultado = await cliente.query(`
        UPDATE conjuntos_bloqueo SET estado='liberado' WHERE id=$1 AND estado='activo'
          AND LEAST(vence_en, vence_inactividad_en) <= $2
      `, [id, instante]);
      if (!resultado.rowCount) return [];
      const { rows } = await cliente.query<{ vueloId: string; asientoId: string }>(`
        UPDATE bloqueos SET estado='liberado', finalizado_en=$2 WHERE conjunto_id=$1 AND estado='activo'
        RETURNING vuelo_id AS "vueloId", asiento_id AS "asientoId"
      `, [id, instante]);
      await cliente.query("UPDATE itinerarios SET estado='vencido', actualizado_en=$2 WHERE id=$1", [grupo.itinerario_id, instante]);
      await cliente.query('DELETE FROM pasajeros WHERE itinerario_id=$1', [grupo.itinerario_id]);
      return rows;
    });
    for (const plaza of plazas) publicar({ ...plaza, estado: 'disponible' });
  }
  return {
    liberar,
    async procesar() {
      const instante = ahora();
      const { rows } = await pool.query<{ id: string }>(`
        SELECT id FROM conjuntos_bloqueo WHERE estado='activo' AND LEAST(vence_en, vence_inactividad_en) <= $1
      `, [new Date(instante)]);
      for (const grupo of rows) await liberar(grupo.id);
      const corte = new Date(instante - plazoBorradorMs);
      await pool.query("DELETE FROM itinerarios WHERE estado='borrador' AND actualizado_en <= $1", [corte]);
    },
  };
}
