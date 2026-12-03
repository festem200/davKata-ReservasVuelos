import type { Aeropuerto } from '../../../shared/contratos.ts';
import { SelectorSugerencias } from '../selector-sugerencias.tsx';

export function SelectorAeropuerto({ campo, etiqueta, opciones, codigo, alElegir, error, deshabilitado = false,
  placeholder = deshabilitado ? 'Elige el origen' : 'Ciudad o aeropuerto' }: {
  campo: 'origen' | 'destino';
  etiqueta: string;
  opciones: Aeropuerto[];
  codigo: string;
  alElegir: (codigo: string) => void;
  error?: string;
  deshabilitado?: boolean;
  placeholder?: string;
}) {
  const elegido = opciones.find((aeropuerto) => aeropuerto.codigo === codigo);
  return <div className={'campo-aeropuerto campo-' + campo}>
    <SelectorSugerencias etiqueta={etiqueta} icono="ubicacion" opciones={opciones.map((aeropuerto) => ({
      id: aeropuerto.codigo,
      titulo: aeropuerto.ciudadServida,
      distintivo: aeropuerto.codigo,
      detalle: aeropuerto.nombre + (aeropuerto.municipio !== aeropuerto.ciudadServida ? ' · ' + aeropuerto.municipio : ''),
    }))} textoElegido={elegido ? elegido.ciudadServida + ' (' + elegido.codigo + ')' : ''}
    alElegir={alElegir} alEditar={() => alElegir('')} error={error} deshabilitado={deshabilitado} placeholder={placeholder} />
  </div>;
}
