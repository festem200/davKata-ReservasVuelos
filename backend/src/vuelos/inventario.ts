import type { Pool } from 'pg';
import type { Asiento, DatosCabina, EstadoAsiento } from '../../../shared/contratos.ts';
import { ErrorPublico } from '../http/errores.ts';
import { exigirSalidaElegible } from './elegibilidad.ts';

export async function leerInventario(pool: Pool, vueloId: string, instante: number): Promise<Asiento[]> {
  const cabina = await leerCabina(pool, vueloId, instante);
  return cabina.plazas.map(({ vueloId, asientoId, estado }) => ({ vueloId, asientoId, estado }));
}

export async function leerCabina(pool: Pool, vueloId: string, instante: number): Promise<DatosCabina & {
  vuelo: { id: string; origen: string; destino: string; salida: string };
}> {
  const { rows } = await pool.query<{
    salida: Date; asientoId: string | null; estado: EstadoAsiento;
    configuracionId: string | null; modelo: string | null; filas: number[] | null; columnas: string[] | null; pasillos: number[] | null;
    fila: number | null; columna: string | null;
    origen: string; destino: string;
  }>(`
    SELECT v.salida, v.origen, v.destino, a.asiento_id AS "asientoId", a.fila, a.columna, c.id AS "configuracionId",
      c.modelo, c.filas, c.columnas, c.pasillos, CASE
      WHEN r.codigo_reserva IS NOT NULL THEN 'ocupado'
      WHEN b.bloqueo_id IS NOT NULL THEN 'bloqueado'
      ELSE 'disponible'
    END AS estado
    FROM vuelos v
    LEFT JOIN configuraciones_cabina c ON v.configuracion_cabina_id=c.id
    LEFT JOIN asientos a USING (vuelo_id)
    LEFT JOIN reservas r ON (r.vuelo_id, r.asiento_id) = (a.vuelo_id, a.asiento_id)
    LEFT JOIN bloqueos b ON (b.vuelo_id, b.asiento_id) = (a.vuelo_id, a.asiento_id)
      AND b.estado = 'activo' AND LEAST(b.vence_en, b.vence_inactividad_en) > $2
    WHERE v.vuelo_id = $1
    ORDER BY a.asiento_id
  `, [vueloId, new Date(instante)]);
  if (!rows.length) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
  const configuracion = rows[0];
  exigirSalidaElegible(configuracion.salida, instante);
  const plazas = rows.flatMap(({ asientoId, estado, fila, columna }) =>
    asientoId === null ? [] : [{ vueloId, asientoId, estado, fila, columna }]);
  const filas = [...new Set([...(configuracion.filas ?? []), ...plazas.flatMap(({ fila }) => fila === null ? [] : [fila])])];
  const columnas = [...new Set([...(configuracion.columnas ?? []), ...plazas.flatMap(({ columna }) => columna === null ? [] : [columna])])];
  const { origen, destino, salida } = configuracion;
  return { vuelo: { id: vueloId, origen, destino, salida: salida.toISOString() },
    configuracionId: configuracion.configuracionId, modelo: configuracion.modelo, plazas, filas: filas.sort((a, b) => a - b),
    columnas, pasillos: configuracion.pasillos ?? [] };
}
