import { ErrorPublico } from '../http/errores.ts';

export function exigirSalidaElegible(salida: Date, instante: number) {
  if (salida.getTime() < instante) throw new ErrorPublico('VUELO_YA_SALIO');
}
