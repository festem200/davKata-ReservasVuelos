import type { Pool } from 'pg';
import type { Asiento, Ocupacion, OcupacionCabina } from '../../../shared/contratos.ts';
import { datosVueloSql, vueloPublico } from './busqueda.ts';
import type { FilaVuelo } from './busqueda.ts';
import { salidaElegibleSql } from './elegibilidad.ts';
import { leerCabina } from './inventario.ts';

export async function leerOcupacion(pool: Pool, vueloId: string, instante: number): Promise<Ocupacion> {
  return (await leerPanel(pool, vueloId, instante)).totales;
}

function contar(plazas: Asiento[]) {
  const totales: Ocupacion = { disponibles: 0, bloqueados: 0, ocupados: 0 };
  const claves = { disponible: 'disponibles', bloqueado: 'bloqueados', ocupado: 'ocupados' } as const;
  for (const { estado } of plazas) totales[claves[estado]]++;
  return totales;
}

export async function leerPanel(pool: Pool, vueloId: string, instante: number): Promise<OcupacionCabina> {
  const { vuelo, ...cabina } = await leerCabina(pool, vueloId, instante);
  return { vuelo, cabina, totales: contar(cabina.plazas), leidoEn: new Date(instante).toISOString() };
}

export async function listarConsultables(pool: Pool, instante: number) {
  const { rows } = await pool.query<FilaVuelo>(`
    ${datosVueloSql} WHERE ${salidaElegibleSql} ORDER BY v.salida, v.vuelo_id
  `, [new Date(instante)]);
  return rows.map(vueloPublico);
}
