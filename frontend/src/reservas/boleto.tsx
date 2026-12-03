import type { Boleto as DatosBoleto, ConfirmacionViaje } from '../../../shared/contratos.ts';

export function Boleto({ boleto }: { boleto: DatosBoleto }) {
  return <section className="panel">
    <h1>Boleto de reserva</h1>
    <dl className="datos">
      <div><dt>Código de reserva</dt><dd data-testid="codigo-reserva" className="codigo">{boleto.codigoReserva}</dd></div>
      <div><dt>Vuelo</dt><dd>{boleto.vueloId}</dd></div>
      <div><dt>Asiento</dt><dd>{boleto.asientoId}</dd></div>
    </dl>
    <a href="/">Buscar otro vuelo</a>
  </section>;
}

export function BoletosViaje({ confirmacion }: { confirmacion: ConfirmacionViaje }) {
  return <section className="panel viaje">
    <h1>Reserva confirmada</h1>
    <p>Código del viaje <strong className="codigo">{confirmacion.codigoConfirmacion}</strong></p>
    {confirmacion.boletos.map((p) => <article key={p.pasajeroOrden}>
      <h2>Boleto del pasajero {p.pasajeroOrden}</h2>
      <p>{p.nombre} {p.apellidos}</p>
      <ul>{p.asignaciones.map((plaza) => <li key={plaza.codigoReserva}>
        {plaza.vueloId} · Asiento {plaza.asientoId} · <span className="codigo">{plaza.codigoReserva}</span>
      </li>)}</ul>
    </article>)}
    <a href="/">Buscar otro vuelo</a>
  </section>;
}
