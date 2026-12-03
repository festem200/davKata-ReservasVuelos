import { useState } from 'react';
import type { FormEvent } from 'react';
import { consultar, mensajeDeError } from '../api.ts';
import { MarcaDaviAir } from '../marca.tsx';
import { EtiquetaCampo, Icono } from '../iconos.tsx';

export function paginaIngreso(destino: string) {
  return '/admin/ingreso?destino=' + encodeURIComponent(destino);
}

function destinoSeguro() {
  const destino = new URLSearchParams(window.location.search).get('destino');
  return destino && /^\/admin\/(?:vuelos\/[A-Za-z0-9_-]+\/)?ocupacion$/.test(destino) ? destino : '/admin/ocupacion';
}

export function IngresoAdmin() {
  const [error, fijarError] = useState<string>();
  const [enviando, fijarEnviando] = useState(false);
  async function entrar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    fijarError(undefined);
    fijarEnviando(true);
    try {
      await consultar('/api/admin/sesion', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario: datos.get('usuario'), credencial: datos.get('credencial') }),
      });
      window.location.assign(destinoSeguro());
    } catch (problema) {
      fijarError(mensajeDeError(problema));
      fijarEnviando(false);
    }
  }
  return <section className="ingreso-daviair" aria-labelledby="titulo-ingreso">
    <div className="ingreso-formulario">
      <div className="ingreso-contenido">
        <MarcaDaviAir />
        <h1 id="titulo-ingreso">Ingreso administrativo</h1>
        <p className="ingreso-ayuda">Ingresa para consultar la ocupación y los asientos.</p>
        <form onSubmit={(e) => void entrar(e)} className="formulario" aria-busy={enviando}>
          <label><EtiquetaCampo icono="persona">Usuario</EtiquetaCampo><input name="usuario" autoComplete="username" maxLength={64} required /></label>
          <label><EtiquetaCampo icono="candado">Contraseña</EtiquetaCampo><input name="credencial" type="password" autoComplete="current-password" maxLength={256} required /></label>
          {error && <p role="alert">{error}</p>}
          <button className="principal" disabled={enviando} type="submit"><Icono nombre="ingresar" />{enviando ? 'Ingresando…' : 'Ingresar'}</button>
        </form>
        <a className="enlace-accion ingreso-volver" href="/"><Icono nombre="volver" />Volver a reservas</a>
      </div>
    </div>
    <section className="ingreso-lateral" aria-labelledby="titulo-operacion">
      <h2 id="titulo-operacion">Operación de vuelos en vivo</h2>
    </section>
  </section>;
}
