import { createRoot } from 'react-dom/client';
import { Pago } from './reservas/pago.tsx';
import { Mapa } from './reservas/mapa.tsx';
import { Itinerario } from './reservas/itinerario.tsx';
import { PagoViaje } from './reservas/pago-viaje.tsx';
import { Busqueda } from './vuelos/busqueda.tsx';
import { Ocupacion } from './vuelos/ocupacion.tsx';
import { IngresoAdmin } from './admin/ingreso.tsx';
import { MarcaDaviAir } from './marca.tsx';
import './estilos.css';

const mapa = /^\/vuelos\/([A-Za-z0-9_-]+)\/?$/.exec(window.location.pathname);

const pago = /^\/pago\/([a-f0-9-]+)\/?$/.exec(window.location.pathname);
const viaje = /^\/viaje\/([a-f0-9-]+)\/?$/.exec(window.location.pathname);
const pagoViaje = /^\/viaje\/([a-f0-9-]+)\/pago\/?$/.exec(window.location.pathname);
const esOcupacion = /^\/admin\/(?:vuelos\/[A-Za-z0-9_-]+\/)?ocupacion\/?$/.test(window.location.pathname);
const esIngreso = /^\/admin\/ingreso\/?$/.test(window.location.pathname);
let vista = <Busqueda />;
if (mapa) vista = <Mapa vueloId={mapa[1]} />;
if (pago) vista = <Pago bloqueoId={pago[1]} />;
if (viaje) vista = <Itinerario id={viaje[1]} />;
if (pagoViaje) vista = <PagoViaje id={pagoViaje[1]} />;
if (esOcupacion) vista = <Ocupacion />;
if (esIngreso) vista = <IngresoAdmin />;

createRoot(document.getElementById('root')!).render(
  <>
    <a href="#contenido" className="saltar">Saltar al contenido</a>
    <header className="cabecera"><div className="contenedor">
      <a href="/" aria-label="DaviAir"><MarcaDaviAir /></a>
      <nav aria-label="Navegación principal"><a href="/admin/ocupacion" aria-current={esOcupacion || esIngreso ? 'page' : undefined}>Ocupación</a></nav>
    </div></header>
    <main className={esIngreso ? 'contenedor contenido-ingreso' : 'contenedor'} id="contenido" tabIndex={-1}>{vista}</main>
  </>,
);
