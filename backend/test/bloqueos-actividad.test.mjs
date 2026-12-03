import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consulta, leerAsientos, obtenerBloqueo } from '../../test/support/api.mjs';
import { crearEscenario, diezMinutos, fechaInicial } from '../../test/support/entorno.mjs';

const tresMinutos = 180_000;
const intervalo = 150_000;

function editar(escenario, bloqueoId, sesion = 'A', opciones = {}) {
  return consulta(escenario, '/api/bloqueos/' + bloqueoId + '/actividad', {
    method: 'POST',
    headers: escenario.cabecerasSesion(sesion),
    ...opciones,
  });
}

test('la edición titular renueva el plazo de inactividad y conserva el límite absoluto', async (t) => {
  const escenario = await crearEscenario({ inactividadMaximaMs: tresMinutos });
  t.after(() => escenario.cerrar());
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  assert.equal((await editar(escenario, bloqueoId, 'B')).estado, 404);
  for (let acumulado = intervalo; acumulado < diezMinutos; acumulado += intervalo) {
    escenario.avanzar(intervalo);
    const respuesta = await editar(escenario, bloqueoId);
    assert.equal(respuesta.estado, 200);
    assert.equal(Date.parse(respuesta.cuerpo.venceEn), fechaInicial + diezMinutos);
    assert.equal(Date.parse(respuesta.cuerpo.venceInactividadEn), fechaInicial + acumulado + tresMinutos);
    await escenario.procesarVencimientos();
    assert.equal((await leerAsientos(escenario))[0].estado, 'bloqueado');
  }
  escenario.avanzar(intervalo);
  const vencido = await editar(escenario, bloqueoId);
  assert.equal(vencido.estado, 409);
  assert.equal(vencido.cuerpo.codigo, 'BLOQUEO_NO_VIGENTE');
  await escenario.procesarVencimientos();
  assert.equal((await leerAsientos(escenario))[0].estado, 'disponible');
});

test('un bloqueo vencido no revive y su liberación atrasada conserva el reemplazo', async (t) => {
  const escenario = await crearEscenario({ inactividadMaximaMs: tresMinutos });
  t.after(() => escenario.cerrar());
  const anterior = await obtenerBloqueo(escenario, 'A');
  assert.equal((await editar(escenario, anterior)).estado, 200);
  escenario.avanzar(tresMinutos);
  assert.equal((await editar(escenario, anterior)).estado, 409);
  const nuevo = await obtenerBloqueo(escenario, 'B');
  await escenario.procesarVencimientos();
  assert.deepEqual(await escenario.leerBloqueosActivos('V001', '12A'), [{ bloqueoId: nuevo }]);
});

test('un reinicio conserva el plazo de la última edición y procesa bloqueos ya vencidos', async (t) => {
  const escenario = await crearEscenario({ inactividadMaximaMs: tresMinutos });
  t.after(() => escenario.cerrar());
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  escenario.avanzar(intervalo);
  assert.equal((await editar(escenario, bloqueoId)).estado, 200);
  escenario.avanzar(tresMinutos - 1);
  await escenario.reiniciarAplicacion();
  assert.deepEqual(await escenario.leerBloqueosActivos('V001', '12A'), [{ bloqueoId }]);
  escenario.avanzar(1);
  await escenario.reiniciarAplicacion();
  assert.deepEqual(await escenario.leerBloqueosActivos('V001', '12A'), []);
  assert.equal((await leerAsientos(escenario))[0].estado, 'disponible');
});
