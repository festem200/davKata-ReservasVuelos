import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable, Writable } from 'node:stream';
import { controlarEstadosDemo } from '../src/vuelos/control-demo.ts';

test('el control de terminal procesa en orden los estados de la demo', async () => {
  const cambios = [];
  const mensajes = [];
  const entrada = Readable.from(['estado M101-20261218 retrasado\nestado M101-20261218 cancelado\n',
    'estado M101-20261218 inventado\nestado M101-20261218 agotado\n']);
  const salida = new Writable({ write(dato, _encoding, callback) { mensajes.push(String(dato)); callback(); } });
  const control = controlarEstadosDemo(entrada, salida, async (...args) => {
    cambios.push(args);
    return true;
  });
  await control.terminado;
  assert.deepEqual(cambios, ['retrasado', 'cancelado', 'agotado'].map((estado) => ['M101-20261218', estado]));
  assert.match(mensajes.join(''), /Usa: estado/);
});
