import { useEffect, useState } from 'react';
import type { OcupacionCabina, Vuelo } from '../../../shared/contratos.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';
import { paginaIngreso } from '../admin/ingreso.tsx';
import { Cabina, LeyendaCabina } from '../reservas/cabina.tsx';

const indicadores = [
  { clave: 'disponibles', etiqueta: 'Disponibles' },
  { clave: 'bloqueados', etiqueta: 'Bloqueados' },
  { clave: 'ocupados', etiqueta: 'Ocupados' },
] as const;

function vueloEnUrl() {
  return /^\/admin\/vuelos\/([A-Za-z0-9_-]+)\/ocupacion\/?$/.exec(window.location.pathname)?.[1] ?? '';
}

export function Ocupacion() {
  const [vueloId, elegirVuelo] = useState(vueloEnUrl);
  const [lista, actualizarLista] = useState<Vuelo[] | null>(null);
  const [errorLista, avisarLista] = useState('');
  const [errorCierre, avisarCierre] = useState('');
  const [reintento, reintentar] = useState(0);
  const seleccionado = lista?.find(({ id }) => id === vueloId);
  const ruta = vueloId ? '/api/admin/vuelos/' + encodeURIComponent(vueloId) : null;
  const inventario = useEstadoEnVivo<OcupacionCabina>(
    ruta ? ruta + '/eventos' : null, 'asiento.actualizado', ruta ? ruta + '/ocupacion' : null, '/api/admin/sesion',
  );
  const datos = inventario.error ? undefined : inventario.datos;
  const horario = seleccionado && new Intl.DateTimeFormat('es-CO', {
    timeZone: seleccionado.zonaHorariaOrigen, dateStyle: 'medium', timeStyle: 'short',
  });

  useEffect(() => {
    function alVolver() { elegirVuelo(vueloEnUrl()); }
    window.addEventListener('popstate', alVolver);
    return () => window.removeEventListener('popstate', alVolver);
  }, []);

  useEffect(() => {
    const controlador = new AbortController();
    avisarLista('');
    consultar<Vuelo[]>('/api/admin/vuelos', { signal: controlador.signal }).then((vuelos) => {
      if (!controlador.signal.aborted) actualizarLista(vuelos);
    }, (error) => {
      if (controlador.signal.aborted) return;
      if (error instanceof ProblemaApi && error.datos.codigo === 'ADMIN_REQUERIDO') window.location.replace(paginaIngreso(window.location.pathname));
      else avisarLista(mensajeDeError(error));
    });
    return () => controlador.abort();
  }, [vueloId, reintento]);

  useEffect(() => {
    if (inventario.codigo === 'ADMIN_REQUERIDO') window.location.replace(paginaIngreso(window.location.pathname));
  }, [inventario.codigo]);
  useEffect(() => {
    if (vueloId) return;
    const cancelar = new AbortController();
    const revisar = setInterval(() => {
      void consultar('/api/admin/sesion', { signal: cancelar.signal }).catch((error: unknown) => {
        if (error instanceof ProblemaApi && error.datos.codigo === 'ADMIN_REQUERIDO') {
          window.location.replace(paginaIngreso(window.location.pathname));
        }
      });
    }, 15_000);
    return () => { clearInterval(revisar); cancelar.abort(); };
  }, [vueloId]);

  async function salir() {
    try {
      const respuesta = await fetch('/api/admin/sesion', { method: 'DELETE' });
      if (!respuesta.ok) throw new Error('Cierre no confirmado.');
      window.location.replace('/admin/ingreso');
    } catch {
      avisarCierre('No se pudo cerrar la sesión. Inténtalo de nuevo.');
    }
  }

  function cambiar(vuelo: string) {
    window.history.pushState(null, '', vuelo ? '/admin/vuelos/' + encodeURIComponent(vuelo) + '/ocupacion' : '/admin/ocupacion');
    elegirVuelo(vuelo);
  }

  return <section>
    <div className="encabezado-panel">
      <h1>Ocupación de vuelos</h1>
      <button className="secundario" onClick={() => void salir()}>Cerrar sesión</button>
    </div>
    {errorCierre && <p role="alert">{errorCierre}</p>}
    <div className="ocupacion-distribucion">
      <aside className="ocupacion-informacion" aria-label="Información del vuelo">
        <div className="panel selector">
          <label htmlFor="vuelo-ocupacion">Vuelo</label>
          <span className="campo-desplegable">
            <select id="vuelo-ocupacion" value={seleccionado ? vueloId : ''} disabled={!lista?.length}
              onChange={(evento) => cambiar(evento.currentTarget.value)}>
              <option value="">Elige un vuelo</option>
              {lista?.map((vuelo) => <option key={vuelo.id} value={vuelo.id}>
                {vuelo.id} · {vuelo.origen} → {vuelo.destino}
              </option>)}
            </select>
          </span>
          {!lista && !errorLista && <p role="status">Consultando los vuelos…</p>}
          {lista?.length === 0 && <p>No hay vuelos consultables.</p>}
          {errorLista && <><p role="alert">{errorLista}</p>
            <button className="principal" onClick={() => reintentar(reintento + 1)}>Reintentar</button></>}
        </div>
        {vueloId && <section className="panel ocupacion-detalle" aria-labelledby="titulo-ocupacion-vuelo">
          <h2 id="titulo-ocupacion-vuelo">Vuelo {vueloId}</h2>
          {seleccionado && horario && <>
            <p className="ocupacion-trayecto">{seleccionado.origen} → {seleccionado.destino}</p>
            <dl className="datos ocupacion-horario">
              <div><dt>Salida</dt><dd><time dateTime={seleccionado.salida}>{horario.format(new Date(seleccionado.salida))}</time></dd></div>
              <div><dt>Llegada</dt><dd><time dateTime={seleccionado.llegada}>{horario.format(new Date(seleccionado.llegada))}</time></dd></div>
            </dl>
          </>}
          {inventario.sinConexion && <p role="status">Reconectando. La cabina y los totales están pendientes de actualizar.</p>}
          {inventario.error && <p role="alert">{inventario.error}</p>}
          {!datos && !inventario.error && !inventario.sinConexion && <p role="status">Consultando totales…</p>}
          {datos && <>
            <dl className="indicadores" aria-live="polite">{indicadores.map(({ clave, etiqueta }) => <div key={clave} className="indicador">
              <dt>{etiqueta}</dt><dd data-testid={'ocupacion-' + clave}>{datos.totales[clave]}</dd>
            </div>)}</dl>
            <LeyendaCabina />
          </>}
        </section>}
      </aside>
      {datos && <div className="ocupacion-mapa">
        <Cabina key={vueloId} datos={datos.cabina} conLeyenda={false} desplazamiento="pagina" />
      </div>}
    </div>
  </section>;
}
