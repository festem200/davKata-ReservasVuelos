import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Aeropuerto, Asignacion, Borrador, SeleccionViaje, Vuelo } from '../../../shared/contratos.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { consultar, mensajeDeError } from '../api.ts';
import { SelectorAeropuerto } from './selector-aeropuerto.tsx';

const moneda = new Intl.NumberFormat('es-CO', { currency: 'COP', style: 'currency', maximumFractionDigits: 0 });
const hora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', timeStyle: 'short' });

function IconoFecha() {
  return <svg className="icono-campo" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
    <rect x="4" y="6" width="16" height="15" rx="2" /><path d="M8 3v6m8-6v6M4 11h16" />
  </svg>;
}

export function PortadaNacional({ aeropuertos, editar, provisionales, alActualizar, cancelar }: {
  aeropuertos: Aeropuerto[]; editar?: Borrador; provisionales?: Asignacion[];
  alActualizar?: (borrador: Borrador) => void; cancelar?: () => void;
}) {
  const [origen, fijarOrigen] = useState(editar?.tramos[0]?.origen ?? '');
  const [destino, fijarDestino] = useState(editar?.tramos[0]?.destino ?? '');
  const [destinos, fijarDestinos] = useState<{ origen: string; opciones: Aeropuerto[] }>();
  const [tipo, fijarTipo] = useState<SeleccionViaje['tipo']>(editar?.tipo ?? 'solo-ida');
  const [salida, fijarSalida] = useState(editar?.tramos[0]?.fecha ?? '');
  const [regreso, fijarRegreso] = useState(editar?.tramos[1]?.fecha ?? '');
  const [pasajeros, fijarPasajeros] = useState(editar?.cantidadPasajeros ?? 1);
  const [paso, fijarPaso] = useState<'buscar' | 'ida' | 'regreso'>('buscar');
  const [ida, fijarIda] = useState<Vuelo>();
  const [error, fijarError] = useState<string>();
  const [campos, fijarCampos] = useState<string[]>([]);
  const [enviando, fijarEnviando] = useState(false);
  const tituloPaso = useRef<HTMLHeadingElement>(null);
  const volverAlBuscador = useRef(false);
  const opciones = destinos?.origen === origen ? destinos.opciones : [];
  const esRegreso = paso === 'regreso';
  const ruta = paso === 'buscar' ? null : '/api/vuelos?' + new URLSearchParams({
    origen: esRegreso ? destino : origen, destino: esRegreso ? origen : destino,
    fecha: esRegreso ? regreso : salida, pasajeros: String(pasajeros),
  });
  const disponibilidad = useEstadoEnVivo<Vuelo[]>('/api/vuelos/eventos', 'vuelo.actualizado capacidad.actualizada', ruta);

  useEffect(() => {
    if (!origen) return;
    const cancelar = new AbortController();
    consultar<Aeropuerto[]>('/api/aeropuertos/' + origen + '/destinos', { signal: cancelar.signal }).then((opciones) => {
      if (cancelar.signal.aborted) return;
      fijarDestinos({ origen, opciones });
      fijarDestino((actual) => opciones.some((a) => a.codigo === actual) ? actual : '');
    }).catch((problema: unknown) => { if (!cancelar.signal.aborted) fijarError(mensajeDeError(problema)); });
    return () => cancelar.abort();
  }, [origen]);

  useEffect(() => {
    if (paso !== 'buscar' || volverAlBuscador.current) {
      tituloPaso.current?.focus();
      volverAlBuscador.current = false;
    }
  }, [paso]);

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const faltan = [...(!origen ? ['origen'] : []), ...(!opciones.some((a) => a.codigo === destino) ? ['destino'] : [])];
    fijarCampos(faltan);
    if (faltan.length) return;
    fijarError(undefined);
    fijarIda(undefined);
    fijarPaso('ida');
  }

  async function elegir(vuelo: Vuelo) {
    fijarError(undefined);
    if (paso === 'ida' && tipo === 'ida-regreso') {
      fijarIda(vuelo);
      fijarPaso('regreso');
      return;
    }
    fijarEnviando(true);
    try {
      const seleccion: SeleccionViaje = {
        tipo, idaId: esRegreso ? ida!.id : vuelo.id, regresoId: esRegreso ? vuelo.id : null,
        cantidadPasajeros: pasajeros,
      };
      const borrador = await consultar<Borrador>('/api/itinerarios' + (editar ? '/' + editar.id : ''), {
        method: editar ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...seleccion, ...(editar ? { asignaciones: provisionales } : {}) }),
      });
      if (alActualizar) alActualizar(borrador);
      else window.location.assign('/viaje/' + borrador.id);
    } catch (problema) {
      fijarError(mensajeDeError(problema));
      fijarEnviando(false);
    }
  }

  if (paso !== 'buscar') return <section key={paso} className="resultados nacionales" aria-labelledby="titulo-resultados">
    <button type="button" className="secundario" onClick={() => {
      fijarError(undefined);
      volverAlBuscador.current = !esRegreso;
      fijarPaso(esRegreso ? 'ida' : 'buscar');
    }}>
      {esRegreso ? 'Volver a los vuelos de ida' : 'Editar búsqueda'}
    </button>
    <h1 id="titulo-resultados" ref={tituloPaso} tabIndex={-1}>{esRegreso ? 'Vuelos de regreso' : 'Vuelos de ida'}</h1>
    <p>{esRegreso ? destino + ' → ' + origen : origen + ' → ' + destino} · {esRegreso ? regreso : salida} · {pasajeros} {pasajeros === 1 ? 'pasajero' : 'pasajeros'}</p>
    <p className="ayuda">Horarios y tarifas de demostración.</p>
    {esRegreso && ida && <p className="ayuda">Ida elegida {ida.id} · Llega a las {hora.format(new Date(ida.llegada))}</p>}
    {disponibilidad.sinConexion && <p role="status">Reconectando con el inventario…</p>}
    {(error || disponibilidad.error) && <p role="alert">{error ?? disponibilidad.error}</p>}
    {!disponibilidad.datos && !disponibilidad.error && <p role="status">Buscando vuelos…</p>}
    {disponibilidad.datos?.length === 0 && <p role="status">No hay salidas para esta fecha.</p>}
    <ul className="vuelos">{disponibilidad.datos?.map((vuelo) => {
      const temprano = esRegreso && ida && Date.parse(vuelo.salida) <= Date.parse(ida.llegada);
      return <li className="panel vuelo vuelo-nacional" key={vuelo.id}>
        <div><strong className="horario">{hora.format(new Date(vuelo.salida))} → {hora.format(new Date(vuelo.llegada))}</strong>
          <small>{vuelo.id} · {vuelo.duracionMinutos} min · {vuelo.estado}</small>
          {temprano && <small>Sale antes de que termine la ida.</small>}
          {!vuelo.elegible && <small>Sin cupo para esta selección.</small>}
        </div>
        <div className="precio-vuelo"><strong>{moneda.format(vuelo.tarifa.monto * pasajeros)}</strong>
          <button type="button" className="principal" disabled={!vuelo.elegible || Boolean(temprano) || enviando}
            aria-label={'Elegir vuelo ' + vuelo.id} onClick={() => void elegir(vuelo)}>Elegir vuelo</button>
        </div>
      </li>;
    })}</ul>
  </section>;

  return <>
    <section className={editar ? 'portada-vuelos portada-edicion' : 'portada-vuelos'} aria-labelledby="titulo-busqueda">
      <div className="encabezado-portada">
        <h1 id="titulo-busqueda" ref={tituloPaso} tabIndex={-1}>
          {editar ? 'Cambiar vuelos' : <>Vuela por <span>Colombia</span></>}
        </h1>
      </div>
      <form className="filtros-nacionales" onSubmit={buscar}>
        <fieldset className="tipo-viaje"><legend>Tipo de viaje</legend>
          <label><input name="tipo" type="radio" checked={tipo === 'solo-ida'} onChange={() => fijarTipo('solo-ida')} /> Solo ida</label>
          <label><input name="tipo" type="radio" checked={tipo === 'ida-regreso'} onChange={() => fijarTipo('ida-regreso')} /> Ida y regreso</label>
        </fieldset>
        <div className="campos-busqueda" data-tipo={tipo}>
          <SelectorAeropuerto campo="origen" etiqueta="Origen" opciones={aeropuertos} codigo={origen}
            alElegir={(codigo) => { fijarOrigen(codigo); fijarCampos([]); }} error={campos.includes('origen') ? 'Elige el origen.' : undefined} />
          <SelectorAeropuerto key={origen} campo="destino" etiqueta="Destino" opciones={opciones} codigo={destino}
            deshabilitado={!origen} alElegir={(codigo) => { fijarDestino(codigo); fijarCampos([]); }}
            error={campos.includes('destino') ? 'Elige un destino habilitado.' : undefined} />
          <label className="campo-salida"><span className="etiqueta-campo"><IconoFecha /> Salida</span><input type="date" value={salida} required onChange={(e) => fijarSalida(e.target.value)} /></label>
          {tipo === 'ida-regreso' && <label className="campo-regreso"><span className="etiqueta-campo"><IconoFecha /> Regreso</span><input type="date" min={salida} value={regreso} required onChange={(e) => fijarRegreso(e.target.value)} /></label>}
          <label className="campo-pasajeros"><span className="etiqueta-campo"><svg className="icono-campo" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6">
            <circle cx="12" cy="7" r="3" /><path d="M5 21v-3a7 7 0 0 1 14 0v3" />
          </svg> Pasajeros</span><input type="number" min="1" max="100" value={pasajeros || ''} required onChange={(e) => fijarPasajeros(Number(e.target.value))} /></label>
          <button className="principal" type="submit">Buscar vuelos</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      {cancelar && <div className="acciones-viaje"><button type="button" className="secundario" onClick={cancelar}>Volver a mi viaje</button></div>}
    </section>
    {!editar && <section className="destinos-portada" aria-labelledby="destinos-titulo">
      <h2 id="destinos-titulo">Destinos nacionales</h2>
      <div className="tarjetas-destino">
        <article><div className="foto-destino cartagena" role="img" aria-label="Ilustración de Cartagena" /><h3>Cartagena</h3></article>
        <article><div className="foto-destino medellin" role="img" aria-label="Ilustración de Medellín" /><h3>Medellín</h3></article>
      </div>
      <div className="campana-demo"><strong>Black Friday</strong><span>Campaña de demostración</span></div>
    </section>}
  </>;
}
