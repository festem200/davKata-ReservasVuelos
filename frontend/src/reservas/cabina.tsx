import { Fragment } from 'react';
import type { CSSProperties } from 'react';
import type { DatosCabina, PlazaCabina } from '../../../shared/contratos.ts';

export function Cabina({ datos, seleccionados = [], activo, alSeleccionar }: {
  datos: DatosCabina;
  seleccionados?: string[];
  activo?: string;
  alSeleccionar?: (asiento: PlazaCabina) => void;
}) {
  const plazasSinPosicion = datos.plazas.filter(({ fila, columna }) => fila === null || columna === null);
  const posiciones = new Map(datos.plazas.map((a) => [a.fila + '/' + a.columna, a]));
  const columnas = datos.columnas.flatMap((columna, i) =>
    datos.pasillos.includes(i + 1) ? [columna, 'pasillo-' + i] : [columna]);
  const estilo = {
    '--cabina-columnas': '1.4rem ' + columnas.map((c) =>
      c.startsWith('pasillo') ? '.7rem' : 'minmax(var(--ancho-minimo-plaza, 2.2rem), 1fr)').join(' '),
  } as CSSProperties;

  function mostrarPlaza(plaza: PlazaCabina) {
    const seleccionado = seleccionados.includes(plaza.asientoId);
    const estado = seleccionado ? 'seleccionado' : plaza.estado;
    const etiqueta = plaza.asientoId + ' ' + estado;
    const contenido = <><strong>{plaza.asientoId}</strong><span aria-hidden="true">{estado === 'ocupado' ? '×' : estado === 'bloqueado' ? '–' : estado === 'seleccionado' ? '✓' : '○'}</span></>;
    return alSeleccionar ? <button type="button" aria-label={etiqueta} aria-pressed={seleccionado}
      className={'plaza-cabina ' + estado} disabled={plaza.estado !== 'disponible' || (seleccionado && activo !== plaza.asientoId)}
      onClick={() => alSeleccionar(plaza)}>{contenido}</button>
      : <span aria-label={etiqueta} role="img" className={'plaza-cabina ' + estado}>{contenido}</span>;
  }
  return <div className="cabina-datos">
    <dl className="leyenda-cabina">
      <div><dt>○</dt><dd>Disponible</dd></div><div><dt>–</dt><dd>Bloqueado</dd></div><div><dt>×</dt><dd>Ocupado</dd></div>
      {alSeleccionar && <div><dt>✓</dt><dd>Seleccionado</dd></div>}
    </dl>
    <div className="cabina-fuselaje" role="group" aria-label="Mapa de cabina">
      <div className="cabina-cuadricula" style={estilo}>
        <span aria-hidden="true" />
        {columnas.map((columna) => <b className="columna-cabina" key={columna} aria-hidden="true">{columna.startsWith('pasillo') ? '' : columna}</b>)}
        {datos.filas.map((fila) => <Fragment key={fila}>
          <b className="columna-cabina" aria-hidden="true">{fila}</b>
          {columnas.map((columna) => {
            const plaza = posiciones.get(fila + '/' + columna);
            return <div key={columna} className="posicion-cabina">{plaza ? mostrarPlaza(plaza) : null}</div>;
          })}
        </Fragment>)}
      </div>
      {plazasSinPosicion.length > 0 && <div className="plazas-sin-fila">
        {plazasSinPosicion.map((plaza) => <div key={plaza.asientoId}>{mostrarPlaza(plaza)}</div>)}
      </div>}
      {!datos.plazas.length && <p>Este vuelo no tiene plazas registradas.</p>}
    </div>
  </div>;
}
