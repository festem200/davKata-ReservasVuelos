import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consulta } from '../../test/support/api.mjs';
import { crearEscenario } from '../../test/support/entorno.mjs';
import colombia from '../../docs/specs/reservas-vuelos/incrementos/experiencia-nacional/fixtures/colombia.json' with { type: 'json' };

export function operarViaje(escenario, sesion, ruta, method = 'GET', cuerpo) {
  return consulta(escenario, '/api/itinerarios' + ruta, {
    method,
    headers: { ...escenario.cabecerasSesion(sesion), ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
}

test('el borrador valida los tramos, los pasajeros y su sesión titular', async (t) => {
  const escenario = await crearEscenario({ nacional: true });
  t.after(() => escenario.cerrar());
  const viaje = { tipo: 'ida-regreso', idaId: 'DEMO-BM-01', regresoId: 'DEMO-MB-01', cantidadPasajeros: 2 };
  const operar = (ruta, method, datos) => operarViaje(escenario, 'A', ruta, method, datos);
  assert.deepEqual((await operar('', 'POST', { ...viaje, regresoId: 'DEMO-MB-00' })).cuerpo.campos, ['regresoId']);
  assert.deepEqual((await operar('', 'POST', { ...viaje, cantidadPasajeros: 99 })).cuerpo.campos, ['cantidadPasajeros']);
  const alta = await operar('', 'POST', viaje);
  assert.equal(alta.estado, 201);
  const { id } = alta.cuerpo;
  assert.equal((await operarViaje(escenario, 'B', '/' + id)).estado, 404);
  const pasajeros = colombia.pasajeros.map(({ nombre, apellidos, documentoDemo, correoDemo, telefonoDemo }) =>
    ({ nombre, apellidos, documentoDemo, correoDemo, telefonoDemo }));
  const invalido = await operar('/' + id + '/pasajeros', 'PUT', { pasajeros: [{ ...pasajeros[0], correoDemo: 'mal' }, pasajeros[1]] });
  assert.equal(invalido.estado, 400);
  assert.deepEqual(invalido.cuerpo.campos, ['pasajeros.1.correoDemo']);
  assert.equal((await operar('/' + id + '/pasajeros', 'PUT', { pasajeros })).estado, 200);
  assert.equal((await operar('/' + id)).cuerpo.pasajeros.length, 2);
  const ajuste = await operar('/' + id, 'PATCH', { tipo: 'solo-ida', idaId: viaje.idaId, cantidadPasajeros: 1 });
  assert.equal(ajuste.estado, 200);
  assert.deepEqual(ajuste.cuerpo.pasajeros.map(({ nombre }) => nombre), [pasajeros[0].nombre]);
});
