import type { Pool } from 'pg';
import type { Asiento, EstadoAsiento } from '../../../shared/contratos.ts';
import { ErrorPublico } from '../http/errores.ts';
import { exigirSalidaElegible } from './elegibilidad.ts';

export async function leerInventario(pool: Pool, vueloId: string, instante: number): Promise<Asiento[]> {
  const { rows } = await pool.query<{ salida: Date; asientoId: string | null; estado: EstadoAsiento }>(`
    SELECT v.salida, a.asiento_id AS "asientoId", CASE
      WHEN r.codigo_reserva IS NOT NULL THEN 'ocupado'
      WHEN b.bloqueo_id IS NOT NULL THEN 'bloqueado'
      ELSE 'disponible'
    END AS estado
    FROM vuelos v
    LEFT JOIN asientos a USING (vuelo_id)
    LEFT JOIN reservas r ON (r.vuelo_id, r.asiento_id) = (a.vuelo_id, a.asiento_id)
    LEFT JOIN bloqueos b ON (b.vuelo_id, b.asiento_id) = (a.vuelo_id, a.asiento_id)
      AND b.estado = 'activo' AND LEAST(b.vence_en, b.vence_inactividad_en) > $2
    WHERE v.vuelo_id = $1
    ORDER BY a.asiento_id
  `, [vueloId, new Date(instante)]);
  if (!rows.length) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
  exigirSalidaElegible(rows[0].salida, instante);
  return rows.flatMap(({ asientoId, estado }) => asientoId === null ? [] : [{ vueloId, asientoId, estado }]);
}
