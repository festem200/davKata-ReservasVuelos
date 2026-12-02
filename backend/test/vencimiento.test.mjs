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
