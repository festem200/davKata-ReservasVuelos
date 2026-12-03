import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Aeropuerto, Asignacion, Borrador, SeleccionViaje, Vuelo } from '../../../shared/contratos.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';
import { SelectorAeropuerto } from './selector-aeropuerto.tsx';
import { EtiquetaCampo, Icono } from '../iconos.tsx';
import { numeroVuelo } from './numero-vuelo.ts';

const moneda = new Intl.NumberFormat('es-CO', { currency: 'COP', style: 'currency', currencyDisplay: 'code', maximumFractionDigits: 0 });
const hora = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', timeStyle: 'short' });
const fechaCompleta = new Intl.DateTimeFormat('es-CO', { timeZone: 'UTC', dateStyle: 'long' });

export function PortadaNacional({ aeropuertos, editar, provisionales, alActualizar, cancelar, tramoInicial }: {
  aeropuertos: Aeropuerto[]; editar?: Borrador; provisionales?: Asignacion[];
  alActualizar?: (borrador: Borrador) => void; cancelar?: () => void;
  tramoInicial?: 'ida' | 'regreso';
}) {
  const [origen, fijarOrigen] = useState(editar?.tramos[0]?.origen ?? '');
  const [destino, fijarDestino] = useState(editar?.tramos[0]?.destino ?? '');
  const [destinos, fijarDestinos] = useState<{ origen: string; opciones: Aeropuerto[] }>();
  const [tipo, fijarTipo] = useState<SeleccionViaje['tipo']>(editar?.tipo ?? 'solo-ida');
  const [salida, fijarSalida] = useState(editar?.tramos[0]?.fecha ?? '');
  const [regreso, fijarRegreso] = useState(editar?.tramos[1]?.fecha ?? '');
  const [pasajeros, fijarPasajeros] = useState(editar?.cantidadPasajeros ?? 1);
  const [paso, fijarPaso] = useState<'buscar' | 'ida' | 'regreso'>(tramoInicial ?? 'buscar');
  const [ida, fijarIda] = useState<Vuelo | undefined>(tramoInicial === 'regreso' ? editar?.tramos[0] : undefined);
  const [error, fijarError] = useState<string>();
  const [campos, fijarCampos] = useState<string[]>([]);
  const [avisoCampo, fijarAvisoCampo] = useState<string>();
  const [enviando, fijarEnviando] = useState(false);
  const tituloPaso = useRef<HTMLHeadingElement>(null);
  const volverAlBuscador = useRef(false);
  const opciones = destinos?.origen === origen ? destinos.opciones : [];
  const esRegreso = paso === 'regreso';
  const origenTramo = esRegreso ? destino : origen;
  const destinoTramo = esRegreso ? origen : destino;
  const fechaTramo = esRegreso ? regreso : salida;
  const ciudades = new Map([...aeropuertos, ...opciones].map(({ codigo, ciudadServida }) => [codigo, ciudadServida]));
  const ruta = paso === 'buscar' ? null : '/api/vuelos?' + new URLSearchParams({
    origen: origenTramo, destino: destinoTramo, fecha: fechaTramo, pasajeros: String(pasajeros),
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

  useEffect(() => {
    if (paso === 'buscar' || !disponibilidad.campos?.length) return;
    fijarCampos(disponibilidad.campos.map((campo) => {
      if (campo === 'fecha') return esRegreso ? 'regreso' : 'salida';
      if (esRegreso && campo === 'origen') return 'destino';
      if (esRegreso && campo === 'destino') return 'origen';
      return campo;
    }));
    fijarAvisoCampo(disponibilidad.codigo === 'FECHA_PASADA' ? 'Elige una fecha de hoy o posterior.' : 'Revisa la fecha elegida.');
    volverAlBuscador.current = true;
    fijarPaso('buscar');
  }, [paso, esRegreso, disponibilidad.campos, disponibilidad.codigo]);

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
    const regresoPrevio = tramoInicial === 'ida' && paso === 'ida' && tipo === 'ida-regreso' ? editar?.tramos[1] : undefined;
    const regresoCompatible = regresoPrevio && regresoPrevio.origen === destino && regresoPrevio.destino === origen &&
      regresoPrevio.fecha === regreso && Date.parse(regresoPrevio.salida) > Date.parse(vuelo.llegada) ? regresoPrevio : undefined;
    if (paso === 'ida' && tipo === 'ida-regreso' && !regresoCompatible) {
      fijarIda(vuelo);
      fijarPaso('regreso');
      return;
    }
    fijarEnviando(true);
    try {
      const seleccion: SeleccionViaje = {
        tipo, idaId: esRegreso ? ida!.id : vuelo.id, regresoId: esRegreso ? vuelo.id : regresoCompatible?.id ?? null,
        cantidadPasajeros: pasajeros,
      };
      const borrador = await consultar<Borrador>('/api/itinerarios' + (editar ? '/' + editar.id : ''), {
        method: editar ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...seleccion, ...(editar ? { asignaciones: provisionales } : {}) }),
      });
      if (alActualizar) alActualizar(borrador);
      else window.location.assign('/viaje/' + borrador.id);
    } catch (problema) {
      const rechazados = problema instanceof ProblemaApi ? problema.datos.campos ?? [] : [];
      fijarError(rechazados.includes('idaId') ? 'El vuelo de ida ya no está disponible. Elige otro vuelo de ida.'
        : rechazados.includes('regresoId') ? 'El vuelo de regreso ya no está disponible. Elige otro vuelo de regreso.'
          : rechazados.includes('cantidadPasajeros') ? 'No hay cupo para todos los pasajeros. Elige otro vuelo.'
            : mensajeDeError(problema));
      fijarEnviando(false);
      if (esRegreso && rechazados.includes('idaId')) {
        fijarIda(undefined);
        fijarPaso('ida');
      } else if (regresoCompatible && rechazados.includes('regresoId')) {
        fijarIda(vuelo);
        fijarPaso('regreso');
      }
    }
  }

  if (paso !== 'buscar') return <section key={paso} className="resultados nacionales" aria-labelledby="titulo-resultados">
    <header className="resultados-portada" data-destino={destinoTramo}>
      <div className="resultados-acciones">
        <button type="button" className="secundario" onClick={() => {
          fijarError(undefined);
          volverAlBuscador.current = !esRegreso;
          fijarPaso(esRegreso ? 'ida' : 'buscar');
        }}><Icono nombre="volver" />{esRegreso ? 'Volver a los vuelos de ida' : 'Editar búsqueda'}</button>
        {cancelar && <button type="button" className="secundario" onClick={cancelar}>
          <Icono nombre="persona" />{tramoInicial ? 'Volver a pasajeros' : 'Volver a mi viaje'}
        </button>}
      </div>
      <h1 id="titulo-resultados" ref={tituloPaso} tabIndex={-1}>{esRegreso ? 'Vuelos de regreso' : 'Vuelos de ida'}</h1>
      <p className="resultados-ruta">
        <span><strong>{ciudades.get(origenTramo) ?? origenTramo}</strong>{ciudades.has(origenTramo) && <small>{origenTramo}</small>}</span>
        <Icono nombre="avion" />
        <span><strong>{ciudades.get(destinoTramo) ?? destinoTramo}</strong>{ciudades.has(destinoTramo) && <small>{destinoTramo}</small>}</span>
      </p>
      <p className="resultados-datos">
        <span><Icono nombre="calendario" /><time dateTime={fechaTramo}>{fechaCompleta.format(new Date(fechaTramo + 'T00:00:00Z'))}</time></span>
        <span><Icono nombre="personas" />{pasajeros} {pasajeros === 1 ? 'pasajero' : 'pasajeros'}</span>
      </p>
    </header>
    <p className="ayuda">Horarios y tarifas de demostración.</p>
    {esRegreso && ida && <p className="ayuda">Ida elegida {numeroVuelo(ida.id)} · Llega a las {hora.format(new Date(ida.llegada))}</p>}
    {disponibilidad.sinConexion && <p role="status">Reconectando con el inventario…</p>}
    {(error || disponibilidad.error) && <p role="alert">{error ?? disponibilidad.error}</p>}
    {!disponibilidad.datos && !disponibilidad.error && <p role="status">Buscando vuelos…</p>}
    {disponibilidad.datos?.length === 0 && <p role="status">No hay salidas para esta fecha.</p>}
    <ul className="vuelos">{disponibilidad.datos?.map((vuelo) => {
      const temprano = esRegreso && ida && Date.parse(vuelo.salida) <= Date.parse(ida.llegada);
      return <li className="panel vuelo vuelo-nacional" key={vuelo.id}>
        <div className="detalle-vuelo-nacional">
          <dl className="horario-nacional">
            <div><dt>Salida</dt><dd><time dateTime={vuelo.salida}>{hora.format(new Date(vuelo.salida))}</time></dd></div>
            {vuelo.duracionMinutos !== undefined && <div className="duracion-nacional"><dt>Duración</dt><dd>{vuelo.duracionMinutos} min</dd></div>}
            <div><dt>Llegada</dt><dd><time dateTime={vuelo.llegada}>{hora.format(new Date(vuelo.llegada))}</time></dd></div>
          </dl>
          <small className="estado-vuelo-nacional"><Icono nombre="avion" />Vuelo {numeroVuelo(vuelo.id)} · {vuelo.estado}</small>
          {temprano && <small>Sale antes de que termine la ida.</small>}
          {!vuelo.elegible && <small>Sin cupo para esta selección.</small>}
        </div>
        <div className="precio-vuelo"><strong>{moneda.format(vuelo.tarifa.monto * pasajeros)}</strong>
          <button type="button" className="principal" disabled={!vuelo.elegible || Boolean(temprano) || enviando}
            aria-label={'Elegir vuelo ' + numeroVuelo(vuelo.id)} onClick={() => void elegir(vuelo)}><Icono nombre="avion" />Elegir vuelo</button>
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
          <label><input name="tipo" type="radio" checked={tipo === 'solo-ida'} onChange={() => fijarTipo('solo-ida')} /><EtiquetaCampo icono="avanzar">Solo ida</EtiquetaCampo></label>
          <label><input name="tipo" type="radio" checked={tipo === 'ida-regreso'} onChange={() => fijarTipo('ida-regreso')} /><EtiquetaCampo icono="cambio">Ida y regreso</EtiquetaCampo></label>
        </fieldset>
        <div className="campos-busqueda" data-tipo={tipo}>
          <SelectorAeropuerto campo="origen" etiqueta="Origen" opciones={aeropuertos} codigo={origen}
            alElegir={(codigo) => { fijarOrigen(codigo); fijarCampos([]); }} error={campos.includes('origen') ? 'Elige el origen.' : undefined} />
          <SelectorAeropuerto key={origen} campo="destino" etiqueta="Destino" opciones={opciones} codigo={destino}
            deshabilitado={!origen} alElegir={(codigo) => { fijarDestino(codigo); fijarCampos([]); }}
            error={campos.includes('destino') ? 'Elige un destino habilitado.' : undefined} />
          <label className="campo-salida"><EtiquetaCampo id="filtro-salida" icono="calendario">Salida</EtiquetaCampo>
            <input type="date" value={salida} required aria-labelledby="filtro-salida" aria-invalid={campos.includes('salida') || undefined}
              aria-describedby={campos.includes('salida') ? 'error-salida' : undefined}
              onChange={(e) => { fijarSalida(e.target.value); fijarCampos((actual) => actual.filter((campo) => campo !== 'salida')); }} />
            {campos.includes('salida') && <small id="error-salida" className="error-campo">{avisoCampo}</small>}</label>
          {tipo === 'ida-regreso' && <label className="campo-regreso"><EtiquetaCampo id="filtro-regreso" icono="calendario">Regreso</EtiquetaCampo>
            <input type="date" min={salida} value={regreso} required aria-labelledby="filtro-regreso" aria-invalid={campos.includes('regreso') || undefined}
              aria-describedby={campos.includes('regreso') ? 'error-regreso' : undefined}
              onChange={(e) => { fijarRegreso(e.target.value); fijarCampos((actual) => actual.filter((campo) => campo !== 'regreso')); }} />
            {campos.includes('regreso') && <small id="error-regreso" className="error-campo">{avisoCampo}</small>}</label>}
          <label className="campo-pasajeros"><EtiquetaCampo icono="personas">Pasajeros</EtiquetaCampo><input type="number" min="1" max="100" value={pasajeros || ''} required onChange={(e) => fijarPasajeros(Number(e.target.value))} /></label>
          <button className="principal" type="submit"><Icono nombre="buscar" />Buscar vuelos</button>
        </div>
        {error && <p role="alert">{error}</p>}
      </form>
      {cancelar && <div className="acciones-viaje"><button type="button" className="secundario" onClick={cancelar}><Icono nombre="volver" />Volver a mi viaje</button></div>}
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
