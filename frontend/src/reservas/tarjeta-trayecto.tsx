import type { ReactNode } from 'react';
import type { Vuelo } from '../../../shared/contratos.ts';
import { Icono } from '../iconos.tsx';
import { numeroVuelo } from '../vuelos/numero-vuelo.ts';

export function TarjetaTrayecto({ vuelo, tramo, ciudades, animado = false, children }: {
  vuelo: Vuelo;
  tramo: 'Ida' | 'Regreso';
  ciudades: ReadonlyMap<string, string>;
  animado?: boolean;
  children?: ReactNode;
}) {
  const horario = new Intl.DateTimeFormat('es-CO', {
    timeZone: vuelo.zonaHorariaOrigen, dateStyle: 'medium', timeStyle: 'short',
  });
  return <article className="tarjeta-trayecto">
    <h3>{tramo} · Vuelo {numeroVuelo(vuelo.id)}</h3>
    <div className="trayecto-extremos">
      <div>
        <span>Origen</span><strong>{ciudades.get(vuelo.origen) ?? vuelo.origen}</strong>
        <time dateTime={vuelo.salida}>{horario.format(new Date(vuelo.salida))}</time>
      </div>
      <div className="trayecto-linea" aria-hidden="true">
        <span className="trayecto-avion" data-animado={animado || undefined}><Icono nombre="avion" /></span>
      </div>
      <div>
        <span>Destino</span><strong>{ciudades.get(vuelo.destino) ?? vuelo.destino}</strong>
        <time dateTime={vuelo.llegada}>{horario.format(new Date(vuelo.llegada))}</time>
      </div>
    </div>
    {children}
  </article>;
}
