import { useEffect, useId, useState } from 'react';
import { EtiquetaCampo } from './iconos.tsx';
import type { NombreIcono } from './iconos.tsx';

export type OpcionSugerida = {
  id: string;
  titulo: string;
  detalle?: string;
  distintivo?: string;
  terminos?: string;
};

function normalizar(texto: string) {
  return texto.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

export function SelectorSugerencias({ id, etiqueta, icono, opciones, textoElegido = '', alElegir, alEditar,
  placeholder, error, deshabilitado = false, flecha = false }: {
  id?: string;
  etiqueta: string;
  icono: NombreIcono;
  opciones: OpcionSugerida[];
  textoElegido?: string;
  alElegir: (id: string) => void;
  alEditar?: () => void;
  placeholder: string;
  error?: string;
  deshabilitado?: boolean;
  flecha?: boolean;
}) {
  const idInterno = useId();
  const campoId = id ?? idInterno;
  const [abierto, fijarAbierto] = useState(false);
  const [busqueda, fijarBusqueda] = useState('');
  const [indice, fijarIndice] = useState(-1);
  const expandido = abierto && !deshabilitado;
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const visibles = opciones.filter((opcion) => {
    const texto = normalizar([opcion.id, opcion.titulo, opcion.detalle, opcion.distintivo, opcion.terminos].join(' '));
    return palabras.every((palabra) => texto.includes(palabra));
  });
  const activa = expandido && visibles[indice] ? campoId + '-opcion-' + indice : undefined;

  useEffect(() => {
    if (activa) document.getElementById(activa)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activa]);

  function cerrar() {
    fijarAbierto(false);
    fijarIndice(-1);
  }

  function elegir(opcion: OpcionSugerida) {
    fijarBusqueda('');
    alElegir(opcion.id);
    cerrar();
  }

  return <div className="selector-sugerencias">
    <label htmlFor={campoId}><EtiquetaCampo icono={icono}>{etiqueta}</EtiquetaCampo></label>
    <span className={flecha ? 'entrada-sugerencias campo-desplegable' : 'entrada-sugerencias'}>
      <input id={campoId} role="combobox" autoComplete="off" aria-autocomplete="list"
        aria-expanded={expandido} aria-controls={campoId + '-opciones'} aria-activedescendant={activa}
        aria-invalid={Boolean(error)} aria-describedby={error ? campoId + '-error' : undefined}
        disabled={deshabilitado} value={expandido ? busqueda : textoElegido || busqueda} placeholder={placeholder}
        onFocus={() => { if (textoElegido) fijarBusqueda(''); fijarAbierto(true); }}
        onClick={() => fijarAbierto(true)}
        onBlur={() => { cerrar(); if (textoElegido) fijarBusqueda(''); }}
        onChange={(evento) => {
          fijarBusqueda(evento.target.value);
          if (textoElegido) alEditar?.();
          fijarIndice(-1);
          fijarAbierto(true);
        }}
        onKeyDown={(evento) => {
          if (evento.key === 'Escape') {
            evento.preventDefault();
            if (textoElegido) fijarBusqueda('');
            cerrar();
          }
          if (evento.key === 'ArrowDown' || evento.key === 'ArrowUp') {
            evento.preventDefault();
            fijarAbierto(true);
            const paso = evento.key === 'ArrowDown' ? 1 : -1;
            fijarIndice((actual) => Math.max(0, Math.min(visibles.length - 1, actual + paso)));
          }
          if (evento.key === 'Enter' && activa) {
            evento.preventDefault();
            elegir(visibles[indice]);
          }
        }} />
    </span>
    <ul id={campoId + '-opciones'} className="sugerencias" role="listbox" aria-label={etiqueta} hidden={!expandido}>
      {visibles.map((opcion, i) => <li key={opcion.id} id={campoId + '-opcion-' + i} role="option"
        aria-selected={expandido && i === indice} onMouseDown={(evento) => evento.preventDefault()} onClick={() => elegir(opcion)}>
        <span><strong>{opcion.titulo}</strong>{opcion.detalle && <small>{opcion.detalle}</small>}</span>
        {opcion.distintivo && <b>{opcion.distintivo}</b>}
      </li>)}
      {!visibles.length && <li role="presentation">Sin coincidencias.</li>}
    </ul>
    {error && <small id={campoId + '-error'} className="error-campo">{error}</small>}
  </div>;
}
