import { useState } from 'react';
import type { FormEvent } from 'react';
import { consultar, mensajeDeError } from '../api.ts';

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
  return <section className="panel">
    <h1>Ingreso administrativo</h1>
    <form onSubmit={(e) => void entrar(e)} className="formulario">
      <label>Usuario<input name="usuario" autoComplete="username" maxLength={64} required /></label>
      <label>Contraseña<input name="credencial" type="password" autoComplete="current-password" maxLength={256} required /></label>
      <button className="principal" disabled={enviando} type="submit">{enviando ? 'Ingresando…' : 'Ingresar'}</button>
    </form>
    {error && <p role="alert">{error}</p>}
  </section>;
}
