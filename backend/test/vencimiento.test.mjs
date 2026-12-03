import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cargarModulo, diezMinutos, fechaInicial } from '../../test/support/entorno.mjs';

const modulo = new URL('../src/reservas/vencimiento.ts', import.meta.url);
const bloqueo = Object.freeze({ bloqueoId: 'B001', venceEn: fechaInicial + diezMinutos });

test('HU-02.4 conserva el bloqueo antes del límite y permite liberar al vencer', async () => {
  const { puedeLiberarPorVencimiento } = await cargarModulo(modulo, 'La regla de vencimiento');
  assert.equal(puedeLiberarPorVencimiento(bloqueo, 'B001', bloqueo.venceEn - 1), false);
  assert.equal(puedeLiberarPorVencimiento(bloqueo, 'B001', bloqueo.venceEn), true);
});

test('HU-02.4 una liberación atrasada conserva el bloqueo de una solicitud posterior', async () => {
  const { puedeLiberarPorVencimiento } = await cargarModulo(modulo, 'La regla de vencimiento');
  const bloqueoPosterior = { bloqueoId: 'B002', venceEn: bloqueo.venceEn + diezMinutos };
  assert.equal(puedeLiberarPorVencimiento(bloqueoPosterior, 'B001', bloqueoPosterior.venceEn), false);
});

test('el grupo renueva un solo reloj y libera las cuatro plazas al vencer', async (t) => {
  const { asignaciones, operarViaje, prepararViaje } = await import('../../test/support/viajes.mjs');
  const { crearEscenario } = await import('../../test/support/entorno.mjs');
  const escenario = await crearEscenario({ nacional: true, inactividadMaximaMs: 180_000 });
  t.after(() => escenario.cerrar());
  const ruta = await prepararViaje(escenario);
  const creado = await operarViaje(escenario, 'A', ruta + '/bloqueos', 'POST', { asignaciones });
  assert.equal(creado.estado, 201);
  escenario.avanzar(120_000);
  const actividad = await operarViaje(escenario, 'A', ruta + '/pago/actividad', 'POST');
  assert.equal(actividad.estado, 200);
  assert.equal(actividad.cuerpo.venceEn, creado.cuerpo.venceEn);
  await escenario.reiniciarAplicacion();
  escenario.avanzar(180_000);
  await escenario.procesarVencimientos();
  for (const plaza of asignaciones) assert.equal((await escenario.leerBloqueosActivos(plaza.vueloId, plaza.asientoId)).length, 0);
  const lectura = await operarViaje(escenario, 'A', ruta);
  assert.equal(lectura.cuerpo.estado, 'vencido');
  assert.equal(lectura.cuerpo.pasajeros.length, 2);
  const ajeno = await operarViaje(escenario, 'B', ruta + '/reanudar', 'POST');
  assert.equal(ajeno.estado, 404);
  const reanudado = await operarViaje(escenario, 'A', ruta + '/reanudar', 'POST');
  assert.equal(reanudado.estado, 200);
  assert.equal(reanudado.cuerpo.estado, 'borrador');
  assert.notEqual('/' + reanudado.cuerpo.id, ruta);
  assert.deepEqual(reanudado.cuerpo.pasajeros, lectura.cuerpo.pasajeros);
  const repetido = await operarViaje(escenario, 'A', ruta + '/reanudar', 'POST');
  assert.equal(repetido.cuerpo.id, reanudado.cuerpo.id);
  const otroBloqueo = await operarViaje(escenario, 'A', '/' + reanudado.cuerpo.id + '/bloqueos', 'POST', { asignaciones });
  assert.equal(otroBloqueo.estado, 201);
  assert.notEqual(otroBloqueo.cuerpo.venceEn, creado.cuerpo.venceEn);
  const confirmacionVieja = await operarViaje(escenario, 'A', ruta + '/pago/confirmacion', 'POST', { pagoFicticio: true });
  assert.equal(confirmacionVieja.estado, 409);
  for (const plaza of asignaciones) assert.deepEqual(await escenario.leerReservasConfirmadas(plaza.vueloId, plaza.asientoId), []);
});
