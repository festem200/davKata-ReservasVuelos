import { createRoot } from 'react-dom/client';
import { Pago } from './reservas/pago.tsx';
import { Mapa } from './reservas/mapa.tsx';
import { Busqueda } from './vuelos/busqueda.tsx';
import './estilos.css';

const mapa = /^\/vuelos\/([A-Za-z0-9_-]+)\/?$/.exec(window.location.pathname);

const pago = /^\/pago\/([a-f0-9-]+)\/?$/.exec(window.location.pathname);
const vista = mapa ? <Mapa vueloId={mapa[1]} /> : pago ? <Pago bloqueoId={pago[1]} /> : <Busqueda />;

createRoot(document.getElementById('root')!).render(
  <>
    <header className="cabecera"><div className="contenedor"><a href="/">Reservas de vuelos</a></div></header>
    <main className="contenedor">{vista}</main>
  </>,
);
