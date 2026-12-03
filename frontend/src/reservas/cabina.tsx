import { Fragment, useId, useRef } from 'react';
import type { CSSProperties } from 'react';
import type { DatosCabina, PlazaCabina } from '../../../shared/contratos.ts';

const estadosCabina = [
  ['disponible', '○', 'Disponible'],
  ['ocupado', '×', 'Ocupado'],
  ['bloqueado', '–', 'Bloqueado'],
  ['seleccionado', '✓', 'Seleccionado'],
] as const;

export function LeyendaCabina({ seleccionable = false }: { seleccionable?: boolean }) {
  return <dl className="leyenda-cabina">
    {estadosCabina.filter(([estado]) => seleccionable || estado !== 'seleccionado').map(([estado, simbolo, etiqueta]) =>
      <div key={estado}><dt className={'muestra-asiento ' + estado} aria-hidden="true">{simbolo}</dt><dd>{etiqueta}</dd></div>)}
  </dl>;
}

export function Cabina({ datos, seleccionados = [], activo, alSeleccionar, deshabilitada = false, conLeyenda = true,
  desplazamiento = 'interno' }: {
  datos: DatosCabina;
  seleccionados?: string[];
  activo?: string;
  alSeleccionar?: (asiento: PlazaCabina) => void;
  deshabilitada?: boolean;
  conLeyenda?: boolean;
  desplazamiento?: 'interno' | 'pagina';
}) {
  const plazasSinPosicion = datos.plazas.filter(({ fila, columna }) => fila === null || columna === null);
  const cabinaExtensa = datos.filas.length > 12;
  const desplazarFilas = cabinaExtensa && desplazamiento === 'interno';
  const identificadorFilas = useId();
  const regionFilas = useRef<HTMLDivElement>(null);
  const posiciones = new Map(datos.plazas.map((a) => [a.fila + '/' + a.columna, a]));
  const columnas = datos.columnas.flatMap((columna, i) =>
    datos.pasillos.includes(i + 1) ? [columna, 'pasillo-' + i] : [columna]);
  const estilo = {
    '--cabina-columnas': '1.4rem ' + columnas.map((c) =>
      c.startsWith('pasillo') ? '.7rem' : 'minmax(var(--ancho-minimo-plaza, 2.2rem), 1fr)').join(' '),
  } as CSSProperties;

  function irAFila(fila: string) {
    const region = regionFilas.current;
    const posicion = document.getElementById(identificadorFilas + '-fila-' + fila);
    if (!region || !posicion) return;
    const encabezado = region.querySelector('.cabina-columna-fija')?.getBoundingClientRect().height ?? 0;
    const referencia = posicion.getBoundingClientRect().top - region.getBoundingClientRect().top;
    region.scrollTo({ top: region.scrollTop + referencia - encabezado - 12 });
  }

  function mostrarPlaza(plaza: PlazaCabina) {
    const seleccionado = seleccionados.includes(plaza.asientoId);
    const asignadoAOtro = seleccionado && activo !== plaza.asientoId;
    const estado = seleccionado ? 'seleccionado' : plaza.estado;
    const etiqueta = plaza.asientoId + ' ' + estado;
    const contenido = <><strong>{plaza.asientoId}</strong><span aria-hidden="true">{estado === 'ocupado' ? '×' : estado === 'bloqueado' ? '–' : estado === 'seleccionado' ? '✓' : '○'}</span></>;
    return alSeleccionar ? <button type="button" aria-label={etiqueta} aria-pressed={seleccionado}
      data-testid={'asiento-' + plaza.asientoId} className={'plaza-cabina ' + estado}
      disabled={deshabilitada || plaza.estado !== 'disponible'} aria-disabled={asignadoAOtro || undefined}
      tabIndex={asignadoAOtro ? -1 : undefined}
      onClick={() => { if (!asignadoAOtro) alSeleccionar(plaza); }}>{contenido}
      <span aria-hidden="true" className="texto-oculto" data-testid={'estado-' + plaza.asientoId}>{plaza.estado}</span>
    </button>
      : <span aria-label={etiqueta} role="img" className={'plaza-cabina ' + estado}>{contenido}</span>;
  }
  return <div className="cabina-datos">
    {conLeyenda && <LeyendaCabina seleccionable={Boolean(alSeleccionar)} />}
    <div className="cabina-fuselaje" role="group" aria-label="Mapa de cabina">
      <div className="cabina-avion">
        <div className="cabina-alas" aria-hidden="true" />
        {cabinaExtensa && <div className="cabina-motores" aria-hidden="true" />}
        <div className="cabina-frente">
          <span className="cabina-parabrisas" aria-hidden="true" />
          <span>Frente del avión</span>
          {datos.modelo && <div className="ficha-cabina">
            <strong>{datos.modelo}</strong>
            <span>{datos.plazas.length} asientos · {datos.filas.length} filas</span>
          </div>}
        </div>
        <div className="cabina-cuerpo">
          {desplazarFilas && <label className="cabina-salto">
            Ir a la fila
            <span className="campo-desplegable">
              <select defaultValue="" aria-controls={identificadorFilas} onChange={(evento) => irAFila(evento.currentTarget.value)}>
                <option value="" disabled>Elige una fila</option>
                {datos.filas.map((fila) => <option key={fila} value={fila}>{fila}</option>)}
              </select>
            </span>
          </label>}
          <div ref={regionFilas} id={identificadorFilas} className={desplazarFilas ? 'cabina-desplazable' : undefined}
            role={cabinaExtensa ? 'region' : undefined}
            aria-label={cabinaExtensa ? 'Filas de la cabina' : undefined}
            tabIndex={desplazarFilas ? 0 : undefined}>
            <div className="cabina-cuadricula" style={estilo}>
              <span className="cabina-columna-fija" aria-hidden="true" />
              {columnas.map((columna) => <b className="columna-cabina cabina-columna-fija" key={columna}
                aria-hidden="true">{columna.startsWith('pasillo') ? '' : columna}</b>)}
              {datos.filas.map((fila) => <Fragment key={fila}>
                <b id={identificadorFilas + '-fila-' + fila} className="columna-cabina" aria-hidden="true">{fila}</b>
                {columnas.map((columna) => {
                  if (columna.startsWith('pasillo')) return <div key={columna} className="cabina-pasillo" aria-hidden="true" />;
                  const plaza = posiciones.get(fila + '/' + columna);
                  return <div key={columna} className="posicion-cabina">{plaza ? mostrarPlaza(plaza) : null}</div>;
                })}
              </Fragment>)}
            </div>
          </div>
          {plazasSinPosicion.length > 0 && <div className="plazas-sin-fila">
            {plazasSinPosicion.map((plaza) => <div key={plaza.asientoId}>{mostrarPlaza(plaza)}</div>)}
          </div>}
          {!datos.plazas.length && <p>Este vuelo no tiene plazas registradas.</p>}
        </div>
        <div className="cabina-cola">
          <span>Parte trasera</span>
          <span className="cabina-aleta" aria-hidden="true" />
        </div>
      </div>
    </div>
  </div>;
}
