import { useEffect, useState } from 'react';
import type { Aeropuerto, OcupacionCabina, Vuelo } from '../../../shared/contratos.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';
import { paginaIngreso } from '../admin/ingreso.tsx';
import { Cabina, LeyendaCabina } from '../reservas/cabina.tsx';
import { EtiquetaCampo, Icono } from '../iconos.tsx';
import { SelectorSugerencias } from '../selector-sugerencias.tsx';
import { numeroVuelo } from './numero-vuelo.ts';

const indicadores = [
  { clave: 'disponibles', etiqueta: 'Disponibles' },
  { clave: 'bloqueados', etiqueta: 'Bloqueados' },
  { clave: 'ocupados', etiqueta: 'Ocupados' },
] as const;
const fechaVuelo = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeZone: 'UTC' });

function vueloEnUrl() {
  return /^\/admin\/vuelos\/([A-Za-z0-9_-]+)\/ocupacion\/?$/.exec(window.location.pathname)?.[1] ?? '';
}

export function Ocupacion() {
  const [vueloId, elegirVuelo] = useState(vueloEnUrl);
  const [lista, actualizarLista] = useState<Vuelo[] | null>(null);
  const [catalogo, fijarCatalogo] = useState<Aeropuerto[]>([]);
  const [origen, filtrarOrigen] = useState('');
  const [destino, filtrarDestino] = useState('');
  const [fecha, filtrarFecha] = useState('');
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
  const aeropuertos = new Map(catalogo.map((aeropuerto) => [aeropuerto.codigo, aeropuerto.ciudadServida]));
  const vuelosFiltrados = (lista ?? []).filter((vuelo) =>
    (!origen || vuelo.origen === origen) && (!destino || vuelo.destino === destino) && (!fecha || vuelo.fecha === fecha));

  function opcionesCiudad(campo: 'origen' | 'destino') {
    return [...new Set((lista ?? []).map((vuelo) => vuelo[campo]))].map((codigo) => ({
      id: codigo, titulo: aeropuertos.get(codigo) ?? codigo, distintivo: aeropuertos.has(codigo) ? codigo : undefined,
    })).sort((a, b) => a.titulo.localeCompare(b.titulo, 'es-CO'));
  }

  useEffect(() => {
    const cancelar = new AbortController();
    void consultar<Aeropuerto[]>('/api/aeropuertos?alcance=todos', { signal: cancelar.signal }).then((ciudades) => {
      if (!cancelar.signal.aborted) fijarCatalogo(ciudades);
    }, () => {});
    return () => cancelar.abort();
  }, []);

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
    if (vuelo === vueloId) return;
    window.history.pushState(null, '', vuelo ? '/admin/vuelos/' + encodeURIComponent(vuelo) + '/ocupacion' : '/admin/ocupacion');
    elegirVuelo(vuelo);
  }

  return <section>
    <div className="encabezado-panel">
      <h1>Ocupación de vuelos</h1>
      <button className="secundario" onClick={() => void salir()}><Icono nombre="salir" />Cerrar sesión</button>
    </div>
    {errorCierre && <p role="alert">{errorCierre}</p>}
    <div className="ocupacion-distribucion">
      <aside className="ocupacion-informacion" aria-label="Información del vuelo">
        <div className="panel selector">
          <div className="filtros-ocupacion">
            <div className="ocupacion-buscar-vuelo">
              <SelectorSugerencias id="vuelo-ocupacion" etiqueta="Vuelo" icono="avion" flecha
                placeholder="Número o ruta" deshabilitado={!lista?.length} alElegir={cambiar}
                textoElegido={seleccionado ? `${numeroVuelo(seleccionado.id)} · ${seleccionado.origen} → ${seleccionado.destino}` : ''}
                opciones={vuelosFiltrados.map((vuelo) => ({
                  id: vuelo.id,
                  titulo: `${numeroVuelo(vuelo.id)} · ${vuelo.origen} → ${vuelo.destino}`,
                  detalle: fechaVuelo.format(new Date(vuelo.fecha)),
                  terminos: `${vuelo.fecha} ${aeropuertos.get(vuelo.origen) ?? ''} ${aeropuertos.get(vuelo.destino) ?? ''}`,
                }))} />
            </div>
            <SelectorSugerencias etiqueta="Origen" icono="ubicacion" opciones={opcionesCiudad('origen')}
              textoElegido={aeropuertos.get(origen) ?? origen} alElegir={filtrarOrigen} alEditar={() => filtrarOrigen('')}
              placeholder="Ciudad o código" deshabilitado={!lista?.length} />
            <SelectorSugerencias etiqueta="Destino" icono="ubicacion" opciones={opcionesCiudad('destino')}
              textoElegido={aeropuertos.get(destino) ?? destino} alElegir={filtrarDestino} alEditar={() => filtrarDestino('')}
              placeholder="Ciudad o código" deshabilitado={!lista?.length} />
            <label className="ocupacion-fecha"><EtiquetaCampo icono="calendario">Fecha</EtiquetaCampo>
              <input type="date" value={fecha} onChange={(evento) => filtrarFecha(evento.target.value)} disabled={!lista?.length} />
            </label>
            <button type="button" className="secundario" disabled={!origen && !destino && !fecha} onClick={() => {
              filtrarOrigen(''); filtrarDestino(''); filtrarFecha('');
            }}><Icono nombre="reintentar" />Limpiar filtros</button>
          </div>
          {!lista && !errorLista && <p role="status">Consultando los vuelos…</p>}
          {lista?.length === 0 && <p>No hay vuelos consultables.</p>}
          {errorLista && <><p role="alert">{errorLista}</p>
            <button className="principal" onClick={() => reintentar(reintento + 1)}><Icono nombre="reintentar" />Reintentar</button></>}
        </div>
        {vueloId && <section className="panel ocupacion-detalle" aria-labelledby="titulo-ocupacion-vuelo">
          <h2 id="titulo-ocupacion-vuelo">Vuelo {numeroVuelo(vueloId)}</h2>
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
