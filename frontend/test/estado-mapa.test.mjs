import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cargarModulo } from '../../test/support/entorno.mjs';

const modulo = new URL('../src/reservas/estado-mapa.ts', import.meta.url);
const disponible = Object.freeze({
  seleccion: null,
  disponibilidad: Object.freeze({ '12A': 'disponible', '12B': 'disponible' }),
  aviso: null,
});

test('HU-02.1 seleccionar el 12A solo cambia la selección provisional', async () => {
  const { reducirMapa } = await cargarModulo(modulo, 'El reducer del mapa');
  const siguiente = reducirMapa(disponible, { tipo: 'seleccionar', asientoId: '12A' });
  assert.equal(siguiente.seleccion, '12A');
  assert.deepEqual(siguiente.disponibilidad, disponible.disponibilidad);
});

test('HU-02.2 un evento confirmado actualiza la disponibilidad del asiento indicado', async () => {
  const { reducirMapa } = await cargarModulo(modulo, 'El reducer del mapa');
  const siguiente = reducirMapa(disponible, {
    tipo: 'disponibilidad-actualizada', asientoId: '12A', estado: 'bloqueado',
  });
  assert.equal(siguiente.disponibilidad['12A'], 'bloqueado');
  assert.equal(siguiente.disponibilidad['12B'], 'disponible');
});

test('HU-02.3 un conflicto permite informar que se debe elegir otro asiento', async () => {
  const { reducirMapa } = await cargarModulo(modulo, 'El reducer del mapa');
  const anterior = { ...disponible, seleccion: '12A' };
  const siguiente = reducirMapa(anterior, {
    tipo: 'pago-rechazado', asientoId: '12A', codigo: 'ASIENTO_NO_DISPONIBLE', estado: 'bloqueado',
  });
  assert.equal(siguiente.disponibilidad['12A'], 'bloqueado');
  assert.equal(siguiente.aviso, 'ASIENTO_NO_DISPONIBLE');
});
