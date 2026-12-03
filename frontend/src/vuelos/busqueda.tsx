import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import type { Aeropuerto, Vuelo } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError } from '../api.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { PortadaNacional } from './portada.tsx';
import { EtiquetaCampo, Icono } from '../iconos.tsx';

export function Busqueda() {
  const [catalogo, fijarCatalogo] = useState<Aeropuerto[]>();
  const [error, fijarError] = useState<string>();
  useEffect(() => {
    const cancelar = new AbortController();
    consultar<Aeropuerto[]>('/api/aeropuertos', { signal: cancelar.signal }).then(fijarCatalogo)
      .catch((problema: unknown) => { if (!cancelar.signal.aborted) fijarError(mensajeDeError(problema)); });
    return () => cancelar.abort();
  }, []);
  if (error) return <p role="alert">{error}</p>;
  if (!catalogo) return <p role="status">Cargando el buscador…</p>;
  return catalogo.length ? <PortadaNacional aeropuertos={catalogo} /> : <BusquedaPorCodigo />;
}

function BusquedaPorCodigo() {
  const [lectura, fijarLectura] = useState<string | null>(null);
  const vuelos = useEstadoEnVivo<Vuelo[]>(lectura ? '/api/vuelos/eventos' : null, 'vuelo.actualizado', lectura);
  const errorOrigen = vuelos.campos?.includes('origen');
  const errorDestino = vuelos.campos?.includes('destino');
  const errorFecha = vuelos.campos?.includes('fecha');

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const filtros = new URLSearchParams({
      origen: String(datos.get('origen')).toUpperCase(),
      destino: String(datos.get('destino')).toUpperCase(),
      fecha: String(datos.get('fecha')),
    });
    const ruta = '/api/vuelos?' + filtros;
    if (ruta === lectura) vuelos.actualizar.current();
    fijarLectura(ruta);
  }

  return <>
    <section className="panel busqueda">
      <h1>Buscar vuelos</h1>
      <form className="formulario filtros" onSubmit={buscar}>
        <label><EtiquetaCampo id="filtro-origen" icono="ubicacion">Origen</EtiquetaCampo><input name="origen" placeholder="BOG" pattern="[a-zA-Z]{3}" maxLength={3} required aria-labelledby="filtro-origen"
          aria-invalid={errorOrigen || undefined} aria-describedby={errorOrigen ? 'error-origen' : undefined} />
          {errorOrigen && <small className="error-campo" id="error-origen">Elige un aeropuerto de origen válido.</small>}</label>
        <label><EtiquetaCampo id="filtro-destino" icono="ubicacion">Destino</EtiquetaCampo><input name="destino" placeholder="MDE" pattern="[a-zA-Z]{3}" maxLength={3} required aria-labelledby="filtro-destino"
          aria-invalid={errorDestino || undefined} aria-describedby={errorDestino ? 'error-destino' : undefined} />
          {errorDestino && <small className="error-campo" id="error-destino">Elige un aeropuerto de destino válido.</small>}</label>
        <label><EtiquetaCampo icono="calendario">Fecha</EtiquetaCampo><input type="date" name="fecha" required aria-describedby="calendario-origen"
          aria-invalid={errorFecha || undefined} /></label>
        <button className="principal" type="submit"><Icono nombre="buscar" />Buscar vuelos</button>
      </form>
      <p className="ayuda" id="calendario-origen">La fecha corresponde a la zona horaria del aeropuerto de origen.</p>
      {vuelos.error && <p role="alert">{vuelos.error}</p>}
    </section>
    {lectura && <section className="resultados" aria-label="Resultados de la búsqueda">
      {vuelos.sinConexion && <p role="status">Reconectando. La lista está pendiente de actualizar.</p>}
      {!vuelos.datos && !vuelos.error && <p role="status">Buscando vuelos…</p>}
      {vuelos.datos?.length === 0 && <p role="status">No hay vuelos que coincidan con los filtros.</p>}
      <ul className="vuelos">
        {vuelos.datos?.map((vuelo) => <Resultado key={vuelo.id} vuelo={vuelo} />)}
      </ul>
    </section>}
  </>;
}

function Resultado({ vuelo }: { vuelo: Vuelo }) {
  const hora = new Intl.DateTimeFormat('es-CO', { timeZone: vuelo.zonaHorariaOrigen, dateStyle: 'short', timeStyle: 'short' });
  const tarifa = new Intl.NumberFormat('es-CO', { style: 'currency', currency: vuelo.tarifa.moneda, currencyDisplay: 'code' });
  return <li className="panel vuelo">
    <div className="ruta-vuelo"><strong>{vuelo.origen} → {vuelo.destino}</strong><span>{vuelo.id}</span></div>
    <dl className="datos">
      <div><dt>Salida</dt><dd><time dateTime={vuelo.salida}>{hora.format(new Date(vuelo.salida))}</time></dd></div>
      <div><dt>Llegada</dt><dd><time dateTime={vuelo.llegada}>{hora.format(new Date(vuelo.llegada))}</time></dd></div>
      <div><dt>Tarifa</dt><dd>{tarifa.format(vuelo.tarifa.monto)}</dd></div>
      <div><dt>Estado</dt><dd data-testid={'estado-vuelo-' + vuelo.id} aria-live="polite">{vuelo.estado}</dd></div>
    </dl>
    <a className="enlace-accion" href={'/vuelos/' + encodeURIComponent(vuelo.id)} aria-label={'Elegir vuelo ' + vuelo.id}><Icono nombre="avion" />Elegir vuelo</a>
  </li>;
}
