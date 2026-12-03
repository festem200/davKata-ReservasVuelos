import { ErrorPublico } from '../http/errores.ts';
import type { PoolClient } from 'pg';

export function exigirSalidaElegible(salida: Date, instante: number) {
  if (salida.getTime() < instante) throw new ErrorPublico('VUELO_YA_SALIO');
}

export type VueloReservable = { salida: Date; estado: string };

export function exigirVueloReservable({ salida, estado }: VueloReservable, instante: number) {
  exigirSalidaElegible(salida, instante);
  if (estado !== 'programado' && estado !== 'retrasado') throw new ErrorPublico('VUELO_NO_ELEGIBLE');
}

export async function leerVueloParaReserva(cliente: PoolClient, vueloId: string) {
  const { rows: [vuelo] } = await cliente.query<VueloReservable>(
    'SELECT salida, estado FROM vuelos WHERE vuelo_id=$1 FOR SHARE', [vueloId]);
  if (!vuelo) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
  return vuelo;
}

export const salidaElegibleSql = 'v.salida >= $1';
export const fechaSalidaSql = '(v.salida AT TIME ZONE a.zona_horaria)::date';
