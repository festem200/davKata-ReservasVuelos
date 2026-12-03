import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { test } from 'node:test';
import { promisify } from 'node:util';
import { consulta } from '../../test/support/api.mjs';
import { crearEscenario } from '../../test/support/entorno.mjs';

test('la autorización administrativa es independiente y el cierre termina el stream', async (t) => {
  const escenario = await crearEscenario({ nacional: true });
  t.after(() => escenario.cerrar());
  const ruta = '/api/admin/vuelos/DEMO-BM-01';
  const comprador = escenario.cabecerasSesion('A');
  assert.equal((await consulta(escenario, ruta + '/ocupacion', { headers: comprador })).estado, 401);
  assert.equal((await consulta(escenario, '/api/vuelos/DEMO-BM-01/ocupacion', { headers: comprador })).estado, 401);
  assert.equal((await fetch(escenario.url + '/admin/vuelos/DEMO-BM-01/ocupacion', { redirect: 'manual' })).status, 302);
  assert.equal((await consulta(escenario, '/api/admin/sesion', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ usuario: 'operador-demo', credencial: 'incorrecta' }),
  })).estado, 401);
  const headers = await escenario.cabecerasAdmin();
  assert.equal((await consulta(escenario, '/api/admin/sesion', { headers })).estado, 200);
  const inventario = await consulta(escenario, ruta + '/ocupacion', { headers });
  assert.equal(inventario.estado, 200);
  assert.equal(inventario.cuerpo.cabina.plazas.find((p) => p.asientoId === '14F').estado, 'ocupado');
  assert.equal(inventario.cuerpo.totales.ocupados, 1);
  assert.ok(!JSON.stringify(inventario.cuerpo).includes('codigoReserva'));
  const eventos = await fetch(escenario.url + ruta + '/eventos', { headers, signal: AbortSignal.timeout(3000) });
  assert.equal(eventos.status, 200);
  const lector = eventos.body.getReader();
  assert.equal((await lector.read()).done, false);
  const salida = await fetch(escenario.url + '/api/admin/sesion', {
    method: 'DELETE', headers: { ...headers, origin: escenario.url },
  });
  assert.equal(salida.status, 204);
  assert.equal((await lector.read()).done, true);
  assert.equal((await consulta(escenario, ruta + '/ocupacion', { headers })).estado, 401);
});

test('una sesión administrativa caducada no puede consultar el inventario', async (t) => {
  const escenario = await crearEscenario({ nacional: true, vigenciaAdminMs: 900 });
  t.after(() => escenario.cerrar());
  const headers = await escenario.cabecerasAdmin();
  escenario.avanzar(900);
  assert.equal((await consulta(escenario, '/api/admin/vuelos', { headers })).estado, 401);
});

test('el provisionador crea una cuenta nueva y conserva su credencial ante un segundo intento de alta', async (t) => {
  const escenario = await crearEscenario({ nacional: true });
  t.after(() => escenario.cerrar());
  const esquema = await escenario.conClienteDePruebas(async (cliente) =>
    (await cliente.query('SELECT current_schema() AS nombre')).rows[0].nombre);
  const base = new URL(process.env.TEST_DATABASE_URL);
  base.searchParams.set('options', '-c search_path=' + esquema);
  const usuario = 'admin-daviair';
  const inicial = 'solo-para-prueba-inicial';
  const posterior = 'solo-para-prueba-posterior';
  const provisionar = (credencial) => promisify(execFile)(process.execPath,
    ['backend/src/admin/provisionar.ts', usuario, '--solo-crear'], {
      env: { ...process.env, DATABASE_URL: base.href, DEMO_ADMIN_PASSWORD: credencial },
    });
  const ingresar = (credencial) => consulta(escenario, '/api/admin/sesion', {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ usuario, credencial }),
  });

  await provisionar(inicial);
  await assert.rejects(provisionar(posterior), /ya existe/);
  assert.equal((await ingresar(inicial)).estado, 201);
  assert.equal((await ingresar(posterior)).estado, 401);
});
