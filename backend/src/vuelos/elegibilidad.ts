import { ErrorPublico } from '../http/errores.ts';

export function exigirSalidaElegible(salida: Date, instante: number) {
  if (salida.getTime() < instante) throw new ErrorPublico('VUELO_YA_SALIO');
}

export const salidaElegibleSql = 'v.salida >= $1';
export const fechaSalidaSql = '(v.salida AT TIME ZONE a.zona_horaria)::date';
