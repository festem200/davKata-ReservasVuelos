import { useEffect, useState } from 'react';
import type { Ocupacion as Totales, Vuelo } from '../../../shared/contratos.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { consultar, mensajeDeError, rutaVuelo } from '../api.ts';

const indicadores = [
  { clave: 'disponibles', etiqueta: 'Disponibles' },
  { clave: 'bloqueados', etiqueta: 'Bloqueados' },
  { clave: 'ocupados', etiqueta: 'Ocupados' },
] as const;

function vueloEnUrl() {
  return /^\/vuelos\/([A-Za-z0-9_-]+)\/ocupacion\/?$/.exec(window.location.pathname)?.[1] ?? '';
}

export function Ocupacion() {
  const [vueloId, elegirVuelo] = useState(vueloEnUrl);
  const [lista, actualizarLista] = useState<Vuelo[] | null>(null);
  const [errorLista, avisarLista] = useState('');
  const [reintento, reintentar] = useState(0);
  const seleccionado = lista?.find(({ id }) => id === vueloId);
  const ruta = vueloId ? rutaVuelo(vueloId) : null;
  const inventario = useEstadoEnVivo<Totales>(
    ruta ? ruta + '/eventos' : null, 'asiento.actualizado', ruta ? ruta + '/ocupacion' : null,
  );

  useEffect(() => {
    function alVolver() { elegirVuelo(vueloEnUrl()); }
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  useEffect(() => {
    const controlador = new AbortController();
    avisarLista('');
    consultar<Vuelo[]>('/api/vuelos/consultables', { signal: controlador.signal }).then((vuelos) => {
      if (!controlador.signal.aborted) actualizarLista(vuelos);
    }, (error) => {
      if (!controlador.signal.aborted) avisarLista(mensajeDeError(error));
    });
    return () => controlador.abort();
  }, [vueloId, reintento]);

  function cambiar(vuelo: string) {
    window.history.pushState(null, '', vuelo ? '/vuelos/' + encodeURIComponent(vuelo) + '/ocupacion' : '/ocupacion');
    elegirVuelo(vuelo);
  }

  return <section>
    <h1>Ocupación de vuelos</h1>
    <div className="panel selector">
      <label htmlFor="vuelo-ocupacion">Vuelo</label>
      <select id="vuelo-ocupacion" value={seleccionado ? vueloId : ''} disabled={!lista?.length}
        onChange={(evento) => cambiar(evento.currentTarget.value)}>
        <option value="">Elige un vuelo</option>
        {lista?.map((vuelo) => <option key={vuelo.id} value={vuelo.id}>
          {vuelo.id} · {vuelo.origen} → {vuelo.destino}
        </option>)}
      </select>
      {seleccionado && <p className="ayuda">Salida <time dateTime={seleccionado.salida}>{new Intl.DateTimeFormat('es-CO', {
        timeZone: seleccionado.zonaHorariaOrigen, dateStyle: 'medium', timeStyle: 'short',
      }).format(new Date(seleccionado.salida))}</time></p>}
      {!lista && !errorLista && <p role="status">Consultando los vuelos…</p>}
      {lista?.length === 0 && <p>No hay vuelos consultables.</p>}
      {errorLista && <><p role="alert">{errorLista}</p>
        <button className="principal" onClick={() => reintentar(reintento + 1)}>Reintentar</button></>}
    </div>
    {vueloId && <section className="resultados">
      <h2>Vuelo {vueloId}</h2>
      {inventario.sinConexion && <p role="status">Reconectando. Los totales están pendientes de actualizar.</p>}
      {inventario.error && <p role="alert">{inventario.error}</p>}
      {!inventario.datos && !inventario.error && !inventario.sinConexion && <p role="status">Consultando totales…</p>}
      {inventario.datos && !inventario.error &&
        <dl className="indicadores" aria-live="polite">{indicadores.map(({ clave, etiqueta }) => <div key={clave} className="panel indicador">
          <dt>{etiqueta}</dt><dd data-testid={'ocupacion-' + clave}>{inventario.datos?.[clave]}</dd>
        </div>)}</dl>}
    </section>}
  </section>;
}
