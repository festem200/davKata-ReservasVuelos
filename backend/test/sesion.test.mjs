import assert from 'node:assert/strict';
import { once } from 'node:events';
import { test } from 'node:test';
import express from 'express';
import { cargarModulo } from '../../test/support/entorno.mjs';

test('la identidad firmada se conserva y solo admite escrituras con sesión y origen válidos', async () => {
  const { crearSesion } = await cargarModulo(new URL('../src/http/sesion.ts', import.meta.url), 'La sesión firmada');
  const sesion = crearSesion('secreto-de-prueba');
  const app = express();
  app.get('/', sesion.establecer, (req, res) => res.json({ id: sesion.leer(req) ?? res.locals.sesion }));
  app.post('/', sesion.exigirEscritura, (_req, res) => res.json({ id: res.locals.sesion }));
  app.use((error, _req, res, _next) => res.status(error.estado).json({ codigo: error.codigo }));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = 'http://127.0.0.1:' + server.address().port;
  try {
    const inicio = await fetch(url);
    const setCookie = inicio.headers.get('set-cookie');
    assert.match(setCookie, /Path=\/; HttpOnly; SameSite=Lax/i);
    assert.doesNotMatch(setCookie, /Max-Age|Expires/i);
    const Cookie = setCookie.split(';')[0];
    const identidad = await inicio.json();
    assert.match(identidad.id, /^[0-9a-f-]{36}$/);
    const recarga = await fetch(url, { headers: { Cookie } });
    assert.equal(recarga.headers.get('set-cookie'), null);
    assert.deepEqual(await recarga.json(), identidad);
    const escribir = (headers) => fetch(url, { method: 'POST', headers });
    assert.deepEqual(await (await escribir({ Cookie, Origin: url })).json(), identidad);
    for (const headers of [{}, { Cookie: Cookie + 'alterada' }, { Cookie, Origin: 'https://otro.example' }]) {
      const rechazo = await escribir(headers);
      assert.equal(rechazo.status, 403);
      assert.deepEqual(await rechazo.json(), { codigo: 'SESION_REQUERIDA' });
    }
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
