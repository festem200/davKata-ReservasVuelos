import assert from 'node:assert/strict';
import { test } from 'node:test';
import { confirmarPago, consulta, iniciarPago, obtenerBloqueo } from '../../test/support/api.mjs';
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

for (const estado of ['cancelado', 'agotado']) {
  test('el pago individual rechaza un vuelo ' + estado, async (t) => {
    const escenario = await crearEscenario();
    t.after(() => escenario.cerrar());
    const bloqueoId = await obtenerBloqueo(escenario, 'A');
    await escenario.cambiarEstadoVuelo('V001', estado);
    const respuestas = await Promise.all([
      iniciarPago(escenario, 'B', '12B'),
      leer(escenario, bloqueoId, 'A'),
      confirmarPago(escenario, 'A', bloqueoId),
    ]);
    for (const respuesta of respuestas) {
      assert.equal(respuesta.estado, 409);
      assert.equal(respuesta.cuerpo.codigo, 'VUELO_NO_ELEGIBLE');
    }
    assert.deepEqual(await escenario.leerReservasConfirmadas('V001', '12A'), []);
  });
}

for (const [limiteDelVuelo, duracion] of [
  ['el límite absoluto', null], ['la inactividad', 180_000], ['la salida', null],
]) {
  test('la confirmación verifica ' + limiteDelVuelo + ' tras adquirir la fila', async (t) => {
    const escenario = await crearEscenario({ inactividadMaximaMs: duracion });
    t.after(() => escenario.cerrar());
    if (limiteDelVuelo === 'la salida') {
      escenario.avanzar(Date.parse(escenario.datos.vuelos[0].salida) - fechaInicial);
    }
    const bloqueoId = await obtenerBloqueo(escenario, 'A');
    if (limiteDelVuelo !== 'la salida') escenario.avanzar((duracion ?? diezMinutos) - 1);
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
      assert.equal(respuesta.cuerpo.codigo, limiteDelVuelo === 'la salida' ? 'VUELO_YA_SALIO' : 'BLOQUEO_NO_VIGENTE');
    });
    assert.deepEqual(await escenario.leerReservasConfirmadas('V001', '12A'), []);
  });
}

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

test('el pago del viaje es privado, atómico y reutiliza la confirmación en un reintento', async (t) => {
  const { prepararViaje, operarViaje, asignaciones } = await import('../../test/support/viajes.mjs');
  const escenario = await crearEscenario({ nacional: true, inactividadMaximaMs: 180_000 });
  t.after(() => escenario.cerrar());
  const viaje = await prepararViaje(escenario);
  const reserva = await operarViaje(escenario, 'A', viaje + '/bloqueos', 'POST', { asignaciones });
  assert.equal(reserva.estado, 201);
  const ruta = viaje + '/pago/confirmacion';
  const confirmar = (sesion) => operarViaje(escenario, sesion, ruta, 'POST', { pagoFicticio: true });
  assert.equal((await confirmar('B')).estado, 404);
  const { estado, cuerpo } = await confirmar('A');
  assert.equal(estado, 201);
  assert.equal(cuerpo.totalCOP, 850000);
  assert.equal(cuerpo.boletos.length, 2);
  assert.deepEqual(cuerpo.boletos.map((boleto) => boleto.asignaciones.length), [2, 2]);
  const referencias = [cuerpo.referencia, ...cuerpo.boletos.flatMap((boleto) => boleto.asignaciones.map((p) => p.referencia))];
  for (const referencia of referencias) assert.match(referencia, /^\d{6}$/);
  assert.equal(new Set(referencias).size, referencias.length);
  assert.deepEqual(await confirmar('A'), { estado: 200, cuerpo });
  for (const p of asignaciones) assert.equal((await escenario.leerReservasConfirmadas(p.vueloId, p.asientoId)).length, 1);
  assert.deepEqual((await operarViaje(escenario, 'A', ruta)).cuerpo, cuerpo);
});

test('un viaje vencido o con un tramo cancelado confirma cero plazas', async (t) => {
  for (const causa of ['vencimiento', 'cancelación']) await t.test(causa, async (t) => {
    const { prepararViaje, operarViaje, asignaciones } = await import('../../test/support/viajes.mjs');
    const escenario = await crearEscenario({ nacional: true, inactividadMaximaMs: 180_000 });
    t.after(() => escenario.cerrar());
    const viaje = await prepararViaje(escenario);
    assert.equal((await operarViaje(escenario, 'A', viaje + '/bloqueos', 'POST', { asignaciones })).estado, 201);
    if (causa === 'vencimiento') escenario.avanzar(180_000);
    else await escenario.cambiarEstadoVuelo('DEMO-MB-01', 'cancelado');
    const pago = await operarViaje(escenario, 'A', viaje + '/pago/confirmacion', 'POST', { pagoFicticio: true });
    assert.equal(pago.estado, 409);
    for (const p of asignaciones) assert.equal((await escenario.leerReservasConfirmadas(p.vueloId, p.asientoId)).length, 0);
  });
});

test('la confirmación agrupada vuelve a leer el reloj después de esperar al inventario', async (t) => {
  const { prepararViaje, operarViaje, asignaciones } = await import('../../test/support/viajes.mjs');
  const escenario = await crearEscenario({ nacional: true, inactividadMaximaMs: 180_000 });
  t.after(() => escenario.cerrar());
  const viaje = await prepararViaje(escenario);
  assert.equal((await operarViaje(escenario, 'A', viaje + '/bloqueos', 'POST', { asignaciones })).estado, 201);
  await escenario.conClienteDePruebas(async (cliente) => {
    await cliente.query('BEGIN');
    await cliente.query("SELECT 1 FROM asientos WHERE vuelo_id='DEMO-BM-01' AND asiento_id='12A' FOR UPDATE");
    const pago = operarViaje(escenario, 'A', viaje + '/pago/confirmacion', 'POST', { pagoFicticio: true });
    await escenario.conClienteDePruebas(async (observador) => {
      for (let intento = 0; intento < 200; intento++) {
        const { rows: [espera] } = await observador.query(`
          SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE $1=ANY(pg_blocking_pids(pid))
            AND query ILIKE '%FOR UPDATE OF a%') AS pendiente
        `, [cliente.processID]);
        if (espera.pendiente) return;
        await new Promise((resolver) => setTimeout(resolver, 5));
      }
      assert.fail('La confirmación no esperó la primera plaza.');
    });
    escenario.avanzar(180_000);
    await cliente.query('COMMIT');
    assert.equal((await pago).estado, 409);
  });
  for (const p of asignaciones) assert.equal((await escenario.leerReservasConfirmadas(p.vueloId, p.asientoId)).length, 0);
});
