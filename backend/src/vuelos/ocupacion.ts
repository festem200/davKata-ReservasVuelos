import type { Pool } from 'pg';
import type { Ocupacion } from '../../../shared/contratos.ts';
import { leerInventario } from './inventario.ts';

export async function leerOcupacion(pool: Pool, vueloId: string, instante: number): Promise<Ocupacion> {
  const totales: Ocupacion = { disponibles: 0, bloqueados: 0, ocupados: 0 };
  const claves = { disponible: 'disponibles', bloqueado: 'bloqueados', ocupado: 'ocupados' } as const;
  for (const { estado } of await leerInventario(pool, vueloId, instante)) totales[claves[estado]]++;
  return totales;
}
