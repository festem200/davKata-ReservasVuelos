import type { Boleto as DatosBoleto } from '../../../shared/contratos.ts';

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
