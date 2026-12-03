import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import type { Aeropuerto, Borrador, ConfirmacionViaje, Plazos, ResumenViaje } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';
import { FormularioTarjeta } from './pago.tsx';
import { BoletosViaje } from './boleto.tsx';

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
    void leer().catch((problema: unknown) => { if (!cancelar.signal.aborted) fijarError(mensajeDeError(problema)); });
    void consultar<Aeropuerto[]>('/api/aeropuertos?alcance=todos', opciones).then((catalogo) => {
      if (!cancelar.signal.aborted) fijarAeropuertos(catalogo);
    }, () => {});
    return () => cancelar.abort();
  }, [ruta]);
  function avisar(problema: unknown) {
    fijarError(mensajeDeError(problema));
    if (problema instanceof ProblemaApi && ['BLOQUEO_NO_VIGENTE', 'VUELO_YA_SALIO', 'VUELO_NO_ELEGIBLE'].includes(problema.datos.codigo ?? '')) {
      fijarTerminado(true);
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
  return <section className="panel viaje">
    <h1>Pago simulado</h1>
    {error && <p role="alert">{error}</p>}
    {!pago && !error && <p role="status">Verificando tu reserva…</p>}
    {pago && !terminado && <>
      <h2>Resumen del viaje</h2>
      <ul>{pago.tramos.map((vuelo) => <li key={vuelo.id}>
        <strong>{vuelo.origen} → {vuelo.destino} · {vuelo.id}</strong> · {pesos.format(vuelo.tarifa.monto * (viaje?.cantidadPasajeros ?? 1))}
        <ul>{pago.asignaciones.filter((plaza) => plaza.vueloId === vuelo.id).map((plaza) => {
          const pasajero = viaje?.pasajeros.find((p) => p.orden === plaza.pasajeroOrden);
          return <li key={plaza.asientoId}>{pasajero ? pasajero.nombre + ' ' + pasajero.apellidos : 'Pasajero ' + plaza.pasajeroOrden} · Asiento {plaza.asientoId}</li>;
        })}</ul>
      </li>)}</ul>
      <dl className="datos">
        <div><dt>Cargos de asiento</dt><dd>{pesos.format(0)}</dd></div>
        <div><dt>Total simulado</dt><dd data-testid="resumen-total">{pesos.format(pago.totalCOP)}</dd></div>
        <div><dt>Límite del bloqueo</dt><dd><time dateTime={pago.venceEn}>{reloj.format(new Date(pago.venceEn))}</time></dd></div>
        {pago.venceInactividadEn && <div><dt>Límite sin editar</dt><dd><time dateTime={pago.venceInactividadEn}>{reloj.format(new Date(pago.venceInactividadEn))}</time></dd></div>}
      </dl>
      <p id="instruccion-pago">Usa únicamente datos de tarjeta ficticios.</p>
      <FormularioTarjeta enviando={enviando} editar={editar} confirmar={(e) => void confirmar(e)} />
    </>}
    {error && <p><a href="/">Buscar otro vuelo</a></p>}
  </section>;
}
