import { useEffect, useState } from 'react';
import { Icono } from './iconos.tsx';
import { MarcaDaviAir } from './marca.tsx';

export function CabeceraDaviAir() {
  const [sesion, fijarSesion] = useState<boolean>();
  const [cerrando, fijarCerrando] = useState(false);
  const [error, avisar] = useState('');

  useEffect(() => {
    let verificacion: AbortController | undefined;
    function revisar() {
      verificacion?.abort();
      const intento = new AbortController();
      verificacion = intento;
      void fetch('/api/admin/sesion', { cache: 'no-store', signal: intento.signal }).then((respuesta) => {
        if (!intento.signal.aborted) fijarSesion(respuesta.ok);
      }, () => {
        if (!intento.signal.aborted) fijarSesion(false);
      });
    }
    revisar();
    window.addEventListener('focus', revisar);
    return () => {
      verificacion?.abort();
      window.removeEventListener('focus', revisar);
    };
  }, []);

  async function cerrarSesion() {
    fijarCerrando(true);
    avisar('');
    try {
      const respuesta = await fetch('/api/admin/sesion', { method: 'DELETE' });
      if (!respuesta.ok) throw new Error('Cierre no confirmado.');
      window.location.replace('/admin/ingreso');
    } catch {
      avisar('No se pudo cerrar la sesión. Inténtalo de nuevo.');
      fijarCerrando(false);
    }
  }

  return <header className="cabecera">
    <div className="contenedor">
      <a href="/" aria-label="DaviAir"><MarcaDaviAir /></a>
      <nav aria-label="Navegación principal">
        {sesion === true && <button className="cabecera-sesion" type="button" disabled={cerrando} onClick={() => void cerrarSesion()}>
          <Icono nombre="salir" />{cerrando ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>}
        {sesion === false && <a className="cabecera-sesion" href="/admin/ocupacion">
          <Icono nombre="persona" />Iniciar sesión
        </a>}
      </nav>
    </div>
    {error && <p className="contenedor cabecera-error" role="alert">{error}</p>}
  </header>;
}
