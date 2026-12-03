import type { Pool } from 'pg';
import type { Ocupacion } from '../../../shared/contratos.ts';
import { datosVueloSql, vueloPublico } from './busqueda.ts';
import type { FilaVuelo } from './busqueda.ts';
import { salidaElegibleSql } from './elegibilidad.ts';
import { leerInventario } from './inventario.ts';

export async function leerOcupacion(pool: Pool, vueloId: string, instante: number): Promise<Ocupacion> {
  const totales: Ocupacion = { disponibles: 0, bloqueados: 0, ocupados: 0 };
  const claves = { disponible: 'disponibles', bloqueado: 'bloqueados', ocupado: 'ocupados' } as const;
  for (const { estado } of await leerInventario(pool, vueloId, instante)) totales[claves[estado]]++;
  return totales;
}

export async function listarConsultables(pool: Pool, instante: number) {
  const { rows } = await pool.query<FilaVuelo>(`
    ${datosVueloSql} WHERE ${salidaElegibleSql} ORDER BY v.salida, v.vuelo_id
  `, [new Date(instante)]);
  return rows.map(vueloPublico);
}
