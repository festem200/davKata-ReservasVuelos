import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearEscenario } from '../../test/support/entorno.mjs';
import colombia from '../../docs/specs/reservas-vuelos/incrementos/experiencia-nacional/fixtures/colombia.json' with { type: 'json' };

import { asignaciones, operarViaje, prepararViaje } from '../../test/support/viajes.mjs';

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
  const [titular, acompanante] = pasajeros;
  const conContactoCompartido = { ...acompanante, correoDemo: titular.correoDemo, telefonoDemo: titular.telefonoDemo };
  const guardados = await operar('/' + id + '/pasajeros', 'PUT', { pasajeros: [titular, conContactoCompartido] });
  assert.equal(guardados.estado, 200);
  const repetidos = await operar('/' + id + '/pasajeros', 'PUT', {
    pasajeros: [titular, { ...conContactoCompartido, documentoDemo: ` ${titular.documentoDemo} ` }],
  });
  assert.equal(repetidos.estado, 400);
  assert.equal(repetidos.cuerpo.codigo, 'DOCUMENTO_DUPLICADO');
  assert.deepEqual(repetidos.cuerpo.campos, ['pasajeros.2.documentoDemo']);
  assert.deepEqual((await operar('/' + id)).cuerpo.pasajeros, guardados.cuerpo.pasajeros);
  const anterior = { vueloId: viaje.regresoId, pasajeroOrden: 1, asientoId: '2A' };
  const ajuste = await operar('/' + id, 'PATCH', { tipo: 'solo-ida', idaId: viaje.idaId, cantidadPasajeros: 1, asignaciones: [anterior] });
  assert.equal(ajuste.estado, 200);
  assert.deepEqual(ajuste.cuerpo.pasajeros.map(({ nombre }) => nombre), [pasajeros[0].nombre]);
  assert.deepEqual(ajuste.cuerpo.asignacionesInvalidadas, [anterior]);
});

test('un borrador anterior con cédulas repetidas requiere corrección antes de bloquear plazas', async (t) => {
  const escenario = await crearEscenario({ nacional: true });
  t.after(() => escenario.cerrar());
  const ruta = await prepararViaje(escenario);
  const id = ruta.slice(1);
  await escenario.conClienteDePruebas((cliente) => cliente.query(`
    UPDATE pasajeros repetido SET documento_demo=titular.documento_demo
    FROM pasajeros titular WHERE titular.itinerario_id=$1 AND titular.orden=1
      AND repetido.itinerario_id=titular.itinerario_id AND repetido.orden=2
  `, [id]));
  const bloqueo = await operarViaje(escenario, 'A', ruta + '/bloqueos', 'POST', { asignaciones });
  assert.equal(bloqueo.estado, 400);
  assert.equal(bloqueo.cuerpo.codigo, 'DOCUMENTO_DUPLICADO');
  assert.equal((await operarViaje(escenario, 'A', ruta)).cuerpo.estado, 'borrador');
});
