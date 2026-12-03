import { createRoot } from 'react-dom/client';
import { Pago } from './reservas/pago.tsx';
import { Mapa } from './reservas/mapa.tsx';
import { Busqueda } from './vuelos/busqueda.tsx';
import { Ocupacion } from './vuelos/ocupacion.tsx';
import './estilos.css';

const mapa = /^\/vuelos\/([A-Za-z0-9_-]+)\/?$/.exec(window.location.pathname);

const pago = /^\/pago\/([a-f0-9-]+)\/?$/.exec(window.location.pathname);
const esOcupacion = /^\/(?:vuelos\/[A-Za-z0-9_-]+\/)?ocupacion\/?$/.test(window.location.pathname);
let vista = <Busqueda />;
if (mapa) vista = <Mapa vueloId={mapa[1]} />;
if (pago) vista = <Pago bloqueoId={pago[1]} />;
if (esOcupacion) vista = <Ocupacion />;

createRoot(document.getElementById('root')!).render(
  <>
    <a href="#contenido" className="saltar">Saltar al contenido</a>
    <header className="cabecera"><div className="contenedor">
      <a href="/">Reservas de vuelos</a>
      <nav aria-label="Navegación principal"><a href="/ocupacion" aria-current={esOcupacion ? 'page' : undefined}>Ocupación</a></nav>
    </div></header>
    <main className="contenedor" id="contenido" tabIndex={-1}>{vista}</main>
  </>,
);
