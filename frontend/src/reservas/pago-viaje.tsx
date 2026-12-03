import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Aeropuerto, Borrador, ConfirmacionViaje, Plazos, ResumenViaje } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';
import { Icono } from '../iconos.tsx';
import { FormularioTarjeta } from './pago.tsx';
import { BoletosViaje } from './boleto.tsx';
import { TarjetaTrayecto } from './tarjeta-trayecto.tsx';

const pesos = new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', currencyDisplay: 'code',
  maximumFractionDigits: 0,
});
const reloj = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Bogota' });

export function PagoViaje({ id }: { id: string }) {
  const [viaje, fijarViaje] = useState<Borrador>();
  const [aeropuertos, fijarAeropuertos] = useState<Aeropuerto[]>([]);
  const [pago, fijarPago] = useState<ResumenViaje>();
  const [confirmacion, fijarConfirmacion] = useState<ConfirmacionViaje>();
  const [error, fijarError] = useState<string>();
  const [codigoError, fijarCodigoError] = useState<string>();
  const [terminado, fijarTerminado] = useState(false);
  const [enviando, fijarEnviando] = useState(false);
  const operaciones = useRef(Promise.resolve());
  const ruta = '/api/itinerarios/' + id;
  useEffect(() => {
    const cancelar = new AbortController();
    const opciones = { signal: cancelar.signal };
    async function leer() {
      const borrador = await consultar<Borrador>(ruta, opciones);
      if (cancelar.signal.aborted) return;
      fijarViaje(borrador);
      if (borrador.estado === 'confirmado') fijarConfirmacion(await consultar(ruta + '/pago/confirmacion', opciones));
      else fijarPago(await consultar(ruta + '/pago', opciones));
    }
    void leer().catch((problema: unknown) => { if (!cancelar.signal.aborted) avisar(problema); });
    void consultar<Aeropuerto[]>('/api/aeropuertos?alcance=todos', opciones).then((catalogo) => {
      if (!cancelar.signal.aborted) fijarAeropuertos(catalogo);
    }, () => {});
    return () => cancelar.abort();
  }, [ruta]);
  function avisar(problema: unknown) {
    fijarError(mensajeDeError(problema));
    fijarCodigoError(problema instanceof ProblemaApi ? problema.datos.codigo : undefined);
    if (problema instanceof ProblemaApi && ['BLOQUEO_NO_VIGENTE', 'VUELO_YA_SALIO', 'VUELO_NO_ELEGIBLE'].includes(problema.datos.codigo ?? '')) {
      fijarTerminado(true);
    }
  }
  async function reanudar() {
    fijarEnviando(true);
    try {
      const nuevo = await consultar<Borrador>(ruta + '/reanudar', { method: 'POST' });
      window.location.assign('/viaje/' + nuevo.id + '?paso=asientos');
    } catch (problema) {
      avisar(problema);
    } finally {
      fijarEnviando(false);
    }
  }
  function editar() {
    operaciones.current = operaciones.current.catch(() => {}).then(async () => {
      const plazos = await consultar<Plazos>(ruta + '/pago/actividad', { method: 'POST' });
      fijarPago((actual) => actual && { ...actual, ...plazos });
    });
    void operaciones.current.catch(avisar);
  }
  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    fijarEnviando(true);
    fijarError(undefined);
    try {
      await operaciones.current;
      fijarConfirmacion(await consultar(ruta + '/pago/confirmacion', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pagoFicticio: true }),
      }));
    } catch (problema) {
      avisar(problema);
    } finally {
      fijarEnviando(false);
    }
  }
  if (confirmacion && viaje) return <BoletosViaje confirmacion={confirmacion} tramos={viaje.tramos} aeropuertos={aeropuertos} />;
  const ciudades = new Map(aeropuertos.map((aeropuerto) => [aeropuerto.codigo, aeropuerto.ciudadServida]));
  const pasajeros = new Map(viaje?.pasajeros.map((pasajero) => [pasajero.orden, pasajero.nombre + ' ' + pasajero.apellidos]));
  return <section className="pago-viaje" aria-labelledby="titulo-pago-viaje">
    <header className="pago-cabecera">
      <span className="pago-marca"><Icono nombre="tarjeta" /></span>
      <h1 id="titulo-pago-viaje">Pago simulado</h1>
    </header>
    {error && <p role="alert">{error}</p>}
    {!pago && !error && <p role="status">Verificando tu reserva…</p>}
    {pago && viaje && !terminado && <div className="pago-distribucion">
      <section className="panel pago-resumen" aria-labelledby="titulo-resumen-viaje">
        <h2 id="titulo-resumen-viaje"><Icono nombre="boleto" />Resumen del viaje</h2>
        {pago.tramos.map((vuelo, indice) => <TarjetaTrayecto key={vuelo.id} vuelo={vuelo}
          tramo={indice === 0 ? 'Ida' : 'Regreso'} ciudades={ciudades}>
          <ul className="pago-asignaciones">
            {pago.asignaciones.filter((plaza) => plaza.vueloId === vuelo.id).map((plaza) => <li key={plaza.asientoId}>
              <span className="pago-pasajero"><Icono nombre="persona" />{pasajeros.get(plaza.pasajeroOrden) ?? `Pasajero ${plaza.pasajeroOrden}`}</span>
              <span className="pago-asiento">Asiento {plaza.asientoId}</span>
            </li>)}
          </ul>
          <dl className="pago-importe-tramo">
            <div><dt>Importe del tramo</dt><dd>{pesos.format(vuelo.tarifa.monto * viaje.cantidadPasajeros)}</dd></div>
          </dl>
        </TarjetaTrayecto>)}
        <dl className="pago-importes">
          <div><dt>Cargos de asiento</dt><dd>{pesos.format(0)}</dd></div>
          <div className="pago-total"><dt>Total simulado</dt><dd data-testid="resumen-total">{pesos.format(pago.totalCOP)}</dd></div>
        </dl>
      </section>
      <div className="pago-columna">
        <section className="panel pago-plazos" aria-labelledby="titulo-plazos">
          <h2 id="titulo-plazos"><Icono nombre="reloj" />Plazos de la reserva</h2>
          <dl>
            <div><dt>Límite del bloqueo</dt><dd><time dateTime={pago.venceEn}>{reloj.format(new Date(pago.venceEn))}</time></dd></div>
            {pago.venceInactividadEn && <div><dt>Límite sin editar</dt><dd><time dateTime={pago.venceInactividadEn}>{reloj.format(new Date(pago.venceInactividadEn))}</time></dd></div>}
          </dl>
        </section>
        <section className="panel pago-tarjeta" aria-labelledby="titulo-datos-tarjeta">
          <h2 id="titulo-datos-tarjeta"><Icono nombre="candado" />Datos de la tarjeta</h2>
          <FormularioTarjeta enviando={enviando} editar={editar} confirmar={(e) => void confirmar(e)} />
        </section>
      </div>
    </div>}
    {codigoError === 'BLOQUEO_NO_VIGENTE' && <button type="button" className="principal" disabled={enviando} onClick={() => void reanudar()}>
      <Icono nombre="asiento" />Volver a elegir asientos
    </button>}
    {error && codigoError !== 'BLOQUEO_NO_VIGENTE' && <a className="enlace-accion" href="/"><Icono nombre="buscar" />Buscar otro vuelo</a>}
  </section>;
}
