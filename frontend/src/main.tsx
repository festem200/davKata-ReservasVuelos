import { createRoot } from 'react-dom/client';
import { Mapa } from './reservas/mapa.tsx';
import './estilos.css';

const mapa = /^\/vuelos\/([A-Za-z0-9_-]+)\/?$/.exec(window.location.pathname);

createRoot(document.getElementById('root')!).render(
  <>
    <header className="cabecera"><div className="contenedor"><a href="/">Reservas de vuelos</a></div></header>
    <main className="contenedor">{mapa ? <Mapa vueloId={mapa[1]} /> : <h1>Reservas de vuelos</h1>}</main>
  </>,
);
