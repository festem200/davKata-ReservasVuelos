import type { Aeropuerto, Boleto as DatosBoleto, ConfirmacionViaje, Vuelo } from '../../../shared/contratos.ts';
import { Icono } from '../iconos.tsx';
import { numeroVuelo } from '../vuelos/numero-vuelo.ts';

const pesos = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', currencyDisplay: 'code', maximumFractionDigits: 0 });

export function Boleto({ boleto }: { boleto: DatosBoleto }) {
  return <section className="panel">
    <h1>Boleto de reserva</h1>
    <dl className="datos">
      <div><dt>Código de reserva</dt><dd data-testid="codigo-reserva" className="codigo">{boleto.referencia}</dd></div>
      <div><dt>Vuelo</dt><dd>{numeroVuelo(boleto.vueloId)}</dd></div>
      <div><dt>Asiento</dt><dd>{boleto.asientoId}</dd></div>
    </dl>
    <a className="enlace-accion" href="/"><Icono nombre="buscar" />Buscar otro vuelo</a>
  </section>;
}

export function BoletosViaje({ confirmacion, tramos, aeropuertos }: {
  confirmacion: ConfirmacionViaje;
  tramos: Vuelo[];
  aeropuertos: Aeropuerto[];
}) {
  const ciudades = new Map(aeropuertos.map((aeropuerto) => [aeropuerto.codigo, aeropuerto.ciudadServida]));
  const importePorPasajero = confirmacion.totalCOP / Math.max(1, confirmacion.boletos.length);
  return <section className="confirmacion-viaje" aria-labelledby="titulo-confirmacion">
    <header className="confirmacion-portada">
      <h1 id="titulo-confirmacion">Reserva confirmada</h1>
      <p>Gracias por confiar en nosotros. Disfruta tu vuelo.</p>
      <div className="confirmacion-referencia">
        <Icono nombre="boleto" /><span>Código del viaje</span>
        <strong className="codigo" data-testid="referencia-viaje">{confirmacion.referencia}</strong>
      </div>
    </header>
    <div className="confirmacion-distribucion">
      <section className="panel confirmacion-itinerario" aria-labelledby="titulo-itinerario">
        <h2 id="titulo-itinerario">Tu itinerario</h2>
        {tramos.map((vuelo, indice) => {
          const horario = new Intl.DateTimeFormat('es-CO', {
            timeZone: vuelo.zonaHorariaOrigen, dateStyle: 'medium', timeStyle: 'short',
          });
          return <article className="trayecto-confirmado" key={vuelo.id}>
            <h3>{indice === 0 ? 'Ida' : 'Regreso'} · Vuelo {numeroVuelo(vuelo.id)}</h3>
            <div className="trayecto-extremos">
              <div>
                <span>Origen</span><strong>{ciudades.get(vuelo.origen) ?? vuelo.origen}</strong>
                <time dateTime={vuelo.salida}>{horario.format(new Date(vuelo.salida))}</time>
              </div>
              <div className="trayecto-linea" aria-hidden="true"><span className="trayecto-avion"><Icono nombre="avion" /></span></div>
              <div>
                <span>Destino</span><strong>{ciudades.get(vuelo.destino) ?? vuelo.destino}</strong>
                <time dateTime={vuelo.llegada}>{horario.format(new Date(vuelo.llegada))}</time>
              </div>
            </div>
          </article>;
        })}
      </section>
      <section className="panel confirmacion-comprobante" aria-labelledby="titulo-comprobante">
        <h2 id="titulo-comprobante"><Icono nombre="tarjeta" />Comprobante de pago simulado</h2>
        <dl className="confirmacion-importes">
          {confirmacion.boletos.map((p) => <div key={p.pasajeroOrden}>
            <dt>{p.nombre} {p.apellidos}</dt><dd>{pesos.format(importePorPasajero)}</dd>
          </div>)}
          <div className="confirmacion-total"><dt>Total</dt><dd>{pesos.format(confirmacion.totalCOP)}</dd></div>
        </dl>
      </section>
    </div>
    <div className="confirmacion-boletos">
      {confirmacion.boletos.map((p) => <article className="panel confirmacion-boleto" key={p.pasajeroOrden}>
        <h2><Icono nombre="boleto" />Boleto del pasajero {p.pasajeroOrden}</h2>
        <p>{p.nombre} {p.apellidos}</p>
        <ul>{p.asignaciones.map((plaza) => <li key={plaza.codigoReserva}>
          <span>Vuelo {numeroVuelo(plaza.vueloId)} · Asiento {plaza.asientoId}</span>
          <span>Código de boleto <strong className="codigo" data-testid="referencia-boleto">{plaza.referencia}</strong></span>
        </li>)}</ul>
      </article>)}
    </div>
    <a className="enlace-accion" href="/"><Icono nombre="buscar" />Buscar otro vuelo</a>
  </section>;
}
