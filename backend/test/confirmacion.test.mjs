import assert from 'node:assert/strict';
import { test } from 'node:test';
import { confirmarPago, consulta, obtenerBloqueo } from '../../test/support/api.mjs';
import { crearEscenario, diezMinutos, fechaInicial } from '../../test/support/entorno.mjs';

function leer(escenario, bloqueoId, sesion) {
  return consulta(escenario, '/api/bloqueos/' + bloqueoId, { headers: escenario.cabecerasSesion(sesion) });
}

test('solo la sesión titular puede continuar sin modificar el plazo', async (t) => {
  const escenario = await crearEscenario({ inactividadMaximaMs: 180_000 });
  t.after(() => escenario.cerrar());
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  const primera = await leer(escenario, bloqueoId, 'A');
  assert.equal(primera.estado, 200);
  escenario.avanzar(30_000);
  assert.deepEqual(await leer(escenario, bloqueoId, 'A'), primera);
  assert.equal((await leer(escenario, bloqueoId, 'B')).estado, 404);
  assert.equal((await confirmarPago(escenario, 'B', bloqueoId)).estado, 404);
  const privada = await fetch(escenario.url + '/api/bloqueos/' + bloqueoId, { headers: escenario.cabecerasSesion('A') });
  assert.equal(privada.headers.get('cache-control'), 'no-store');
  assert.equal((await confirmarPago(escenario, 'A', bloqueoId)).estado, 201);
  assert.equal((await confirmarPago(escenario, 'A', bloqueoId)).cuerpo.codigo, 'BLOQUEO_NO_VIGENTE');
});

test('para un vuelo que salió, rechaza continuar y confirmar con el bloqueo vigente', async (t) => {
  const escenario = await crearEscenario();
  t.after(() => escenario.cerrar());
  const salida = Date.parse(escenario.datos.vuelos[0].salida);
  escenario.avanzar(salida - fechaInicial);
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  escenario.avanzar(1);
  assert.equal((await leer(escenario, bloqueoId, 'A')).cuerpo.codigo, 'VUELO_YA_SALIO');
  const confirmacion = await confirmarPago(escenario, 'A', bloqueoId);
  assert.equal(confirmacion.estado, 409);
  assert.equal(confirmacion.cuerpo.codigo, 'VUELO_YA_SALIO');
  assert.deepEqual(await escenario.leerReservasConfirmadas('V001', '12A'), []);
});

test('la confirmación verifica el vencimiento tras adquirir la fila', async (t) => {
  const escenario = await crearEscenario();
  t.after(() => escenario.cerrar());
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  escenario.avanzar(diezMinutos - 1);
  await escenario.conClienteDePruebas(async (cliente) => {
    await cliente.query('BEGIN');
    await cliente.query("SELECT 1 FROM asientos WHERE vuelo_id='V001' AND asiento_id='12A' FOR UPDATE");
    const espera = confirmarPago(escenario, 'A', bloqueoId);
    let esperaTerminada = false;
    void espera.finally(() => { esperaTerminada = true; }).catch(() => {});
    try {
      const limite = Date.now() + 3_000;
      while (!esperaTerminada && Date.now() < limite) {
        await cliente.query('SELECT pg_stat_clear_snapshot()');
        const { rows } = await cliente.query(`SELECT EXISTS(
          SELECT 1 FROM pg_stat_activity WHERE pg_backend_pid() = ANY(pg_blocking_pids(pid))
        ) AS esperando`);
        if (rows[0].esperando) break;
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
      assert.equal(esperaTerminada, false, 'La confirmación debe esperar a que se libere la fila.');
      assert.ok(Date.now() < limite, 'La confirmación debe adquirir la fila antes de verificar.');
      escenario.avanzar(1);
    } finally {
      await cliente.query('ROLLBACK');
    }
    const respuesta = await espera;
    assert.equal(respuesta.estado, 409);
    assert.equal(respuesta.cuerpo.codigo, 'BLOQUEO_NO_VIGENTE');
  });
  assert.deepEqual(await escenario.leerReservasConfirmadas('V001', '12A'), []);
});

test('el contrato rechaza datos adicionales del formulario', async (t) => {
  const escenario = await crearEscenario();
  t.after(() => escenario.cerrar());
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  for (const body of [JSON.stringify({ pagoFicticio: true, numero: 'ficticio' }), '{}', '{']) {
    const respuesta = await consulta(escenario, '/api/bloqueos/' + bloqueoId + '/confirmacion', {
      method: 'POST',
      headers: { ...escenario.cabecerasSesion('A'), 'content-type': 'application/json' },
      body,
    });
    assert.equal(respuesta.estado, 400);
    assert.equal(respuesta.cuerpo.codigo, 'ENTRADA_INVALIDA');
  }
  assert.deepEqual(await escenario.leerReservasConfirmadas('V001', '12A'), []);
});
