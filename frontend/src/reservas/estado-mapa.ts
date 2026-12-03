import type { Asiento, EstadoAsiento } from '../../../shared/contratos.ts';

export type EstadoMapa = { seleccion: string | null; disponibilidad: Record<string, EstadoAsiento>; aviso: string | null };
type Accion =
  | { tipo: 'seleccionar'; asientoId: string }
  | { tipo: 'inventario-recibido'; asientos: Asiento[] }
  | { tipo: 'disponibilidad-actualizada'; asientoId: string; estado: EstadoAsiento }
  | { tipo: 'pago-rechazado'; asientoId: string; estado: EstadoAsiento; codigo: string };

export const mapaInicial: EstadoMapa = { seleccion: null, disponibilidad: {}, aviso: null };

export function reducirMapa(mapa: EstadoMapa, accion: Accion): EstadoMapa {
  if (accion.tipo === 'seleccionar') {
    return mapa.disponibilidad[accion.asientoId] === 'disponible'
      ? { ...mapa, seleccion: accion.asientoId === mapa.seleccion ? null : accion.asientoId, aviso: null }
      : mapa;
  }
  const disponibilidad = accion.tipo === 'inventario-recibido'
    ? Object.fromEntries(accion.asientos.map(({ asientoId, estado }) => [asientoId, estado]))
    : { ...mapa.disponibilidad, [accion.asientoId]: accion.estado };
  const seleccion = mapa.seleccion !== null && disponibilidad[mapa.seleccion] === 'disponible'
    ? mapa.seleccion : null;
  const estadoPerdido = mapa.seleccion && !seleccion ? disponibilidad[mapa.seleccion] : undefined;
  const aviso = accion.tipo === 'pago-rechazado' ? accion.codigo
    : estadoPerdido === 'ocupado' ? 'La plaza ya está ocupada. Elige otro asiento.'
      : estadoPerdido === 'bloqueado' ? 'La plaza quedó bloqueada. Elige otro asiento.' : mapa.aviso;
  return { seleccion, disponibilidad, aviso };
}
