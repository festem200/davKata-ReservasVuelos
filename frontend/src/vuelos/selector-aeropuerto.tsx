import { useId, useState } from 'react';
import type { Aeropuerto } from '../../../shared/contratos.ts';

function clave(texto: string) {
  return texto.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');
}

export function SelectorAeropuerto({ campo, etiqueta, opciones, codigo, alElegir, error, deshabilitado = false }: {
  campo: 'origen' | 'destino';
  etiqueta: string;
  opciones: Aeropuerto[];
  codigo: string;
  alElegir: (codigo: string) => void;
  error?: string;
  deshabilitado?: boolean;
}) {
  const id = useId();
  const [abierto, fijarAbierto] = useState(false);
  const [busqueda, fijarBusqueda] = useState('');
  const [indice, fijarIndice] = useState(-1);
  const elegido = opciones.find((a) => a.codigo === codigo);
  const visibles = opciones.filter((a) => !busqueda || [a.ciudadServida, a.nombre, a.municipio, a.codigo]
    .some((campo) => clave(campo).includes(clave(busqueda.trim()))));
  const expandido = abierto && !deshabilitado;
  function cerrar() {
    fijarAbierto(false);
    fijarIndice(-1);
  }
  function elegir(a: Aeropuerto) {
    fijarBusqueda('');
    alElegir(a.codigo);
    cerrar();
  }
  return <div className={'campo-aeropuerto campo-' + campo}>
    <label htmlFor={id}><span className="etiqueta-campo">
      <svg className="icono-campo" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" />
      </svg>{etiqueta}
    </span></label>
    <input
      id={id}
      role="combobox"
      autoComplete="off"
      aria-autocomplete="list"
      aria-expanded={expandido}
      aria-controls={id + '-opciones'}
      aria-activedescendant={expandido && visibles[indice] ? id + '-opcion-' + indice : undefined}
      aria-invalid={Boolean(error)}
      aria-describedby={error ? id + '-error' : undefined}
      disabled={deshabilitado}
      value={expandido ? busqueda : elegido ? elegido.ciudadServida + ' (' + elegido.codigo + ')' : busqueda}
      placeholder={deshabilitado ? 'Elige el origen' : 'Ciudad o aeropuerto'}
      onFocus={() => { if (elegido) fijarBusqueda(''); fijarAbierto(true); }}
      onBlur={() => { cerrar(); if (codigo) fijarBusqueda(''); }}
      onChange={(e) => {
        fijarBusqueda(e.target.value);
        if (codigo) alElegir('');
        fijarIndice(-1);
        fijarAbierto(true);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          fijarAbierto(true);
          const paso = e.key === 'ArrowDown' ? 1 : -1;
          fijarIndice((actual) => Math.max(0, Math.min(visibles.length - 1, actual + paso)));
        }
        if (e.key === 'Enter' && expandido && visibles[indice]) {
          e.preventDefault();
          elegir(visibles[indice]);
        }
      }}
    />
    <ul id={id + '-opciones'} className="sugerencias" role="listbox" aria-label={etiqueta} hidden={!expandido}>
      {visibles.map((a, i) => <li key={a.codigo} id={id + '-opcion-' + i} role="option"
        aria-selected={i === indice} onMouseDown={(e) => e.preventDefault()} onClick={() => elegir(a)}>
        <span><strong>{a.ciudadServida}</strong><small>{a.nombre}{a.municipio !== a.ciudadServida ? ' · ' + a.municipio : ''}</small></span>
        <b>{a.codigo}</b>
      </li>)}
      {!visibles.length && <li role="presentation">Sin coincidencias.</li>}
    </ul>
    {error && <small id={id + '-error'} className="error-campo">{error}</small>}
  </div>;
}
