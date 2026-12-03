import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consulta, leerAsientos, leerOcupacion, obtenerBloqueo } from '../../test/support/api.mjs';
import { crearEscenario, fechaInicial } from '../../test/support/entorno.mjs';

test('la lista de ocupación omite las salidas pasadas y el acceso directo las rechaza', async (t) => {
  const escenario = await crearEscenario();
  t.after(() => escenario.cerrar());
  const salida = Date.parse(escenario.datos.vuelos[0].salida);
  escenario.avanzar(salida - fechaInicial);
  const ruta = '/api/vuelos/consultables';
  const headers = await escenario.cabecerasAdmin();
  const alSalir = await consulta(escenario, ruta, { headers });
  assert.equal(alSalir.estado, 200);
  assert.deepEqual(alSalir.cuerpo.map(({ id }) => id), ['V001', 'V002', 'V003', 'V004']);
  assert.deepEqual(alSalir.cuerpo[0].tarifa, { monto: 180000, moneda: 'COP' });
  escenario.avanzar(1);
  assert.deepEqual((await consulta(escenario, ruta, { headers })).cuerpo.map(({ id }) => id), ['V004']);
  const expiro = await consulta(escenario, '/api/vuelos/V001/ocupacion', { headers });
  assert.equal(expiro.estado, 409);
  assert.equal(expiro.cuerpo.codigo, 'VUELO_YA_SALIO');
});

test('los tres totales corresponden al mapa incluso antes de que se procese la liberación', async (t) => {
  const escenario = await crearEscenario({ inactividadMaximaMs: 180_000 });
  t.after(() => escenario.cerrar());
  await obtenerBloqueo(escenario, 'A');
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 2, bloqueados: 1, ocupados: 0 });
  escenario.avanzar(180_000);
  const asientos = await leerAsientos(escenario);
  const disponibles = asientos.filter(({ estado }) => estado === 'disponible').length;
  assert.deepEqual(await leerOcupacion(escenario), { disponibles, bloqueados: 0, ocupados: 0 });
});
