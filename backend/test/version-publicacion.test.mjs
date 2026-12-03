import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calcularVersion } from '../../.github/scripts/version-publicacion.mjs';

test('asigna prelanzamientos siguientes e independientes', () => {
  const anteriores = ['v0.1.0-alpha.1', 'v0.1.0-alpha.9', 'v0.1.0-rc.2', 'v0.2.0-rc.12'];
  assert.equal(calcularVersion('0.1.0-alpha.1', 'integration', anteriores), 'v0.1.0-alpha.10');
  assert.equal(calcularVersion('0.1.0-alpha.1', 'laboratory', anteriores), 'v0.1.0-rc.3');
  assert.equal(calcularVersion('0.1.0-alpha.1', 'main', anteriores), 'v0.1.0');
});

test('producción exige una base superior y puede repetir el mismo commit', () => {
  assert.throws(() => calcularVersion('1.9.0', 'main', ['v1.10.0']), /superior/);
  assert.throws(() => calcularVersion('1.9.0', 'main', ['v1.9.0']), /superior/);
  assert.equal(calcularVersion('1.9.0', 'main', ['v1.9.0'], ['v1.9.0']), 'v1.9.0');
  assert.equal(calcularVersion('1.9.0', 'integration', ['v1.9.0-alpha.2'], ['v1.9.0-alpha.2']), 'v1.9.0-alpha.2');
  assert.throws(() => calcularVersion('1.9', 'main', []), /SemVer/);
});
