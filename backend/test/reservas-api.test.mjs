import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearEscenario, diferida, diezMinutos, fechaInicial, umbralInactividadDePrueba } from '../../test/support/entorno.mjs';
import {
  abrirEventos, confirmarPago, consulta, iniciarPago, leerAsientos, leerOcupacion, obtenerBloqueo,
} from '../../test/support/api.mjs';

async function abrirEscenario(t, opciones) {
  const escenario = await crearEscenario(opciones);
  t.after(() => escenario.cerrar());
  return escenario;
}

function estadoDe12A(asientos) {
  return asientos.find(({ asientoId }) => asientoId === '12A')?.estado;
}

function actualizacionDe12A(estado) {
  return ({ vueloId, asientoId, estado: nuevoEstado }) => (
    vueloId === 'V001' && asientoId === '12A' && nuevoEstado === estado
  );
}

async function confirmarReserva(escenario, sesion, bloqueoId) {
  const respuesta = await confirmarPago(escenario, sesion, bloqueoId);
  assert.ok(respuesta.estado >= 200 && respuesta.estado < 300, `La confirmación debe tener éxito. HTTP ${respuesta.estado}.`);
  assert.ok(respuesta.cuerpo.codigoReserva, 'La respuesta debe incluir el código de reserva.');
  return respuesta.cuerpo.codigoReserva;
}

test('HU-01.1 filtra por los tres campos y devuelve horario y tarifa', async (t) => {
  const escenario = await abrirEscenario(t);
  const respuesta = await consulta(escenario, '/api/vuelos?origen=BOG&destino=MDE&fecha=2026-12-18');
  assert.equal(respuesta.estado, 200, 'La búsqueda debe responder con los vuelos coincidentes.');
  assert.deepEqual(respuesta.cuerpo.map(({ id }) => id), ['V001']);
  const [vuelo] = respuesta.cuerpo;
  assert.equal(vuelo.salida, escenario.datos.vuelos[0].salida);
  assert.equal(vuelo.llegada, escenario.datos.vuelos[0].llegada);
  assert.deepEqual(vuelo.tarifa, escenario.datos.vuelos[0].tarifa);
});

test('HU-02.2 publica por SSE el bloqueo confirmado', async (t) => {
  const escenario = await abrirEscenario(t);
  const eventos = await abrirEventos(t, escenario, 'B');
  await obtenerBloqueo(escenario, 'A');
  await eventos.esperar('asiento.actualizado', actualizacionDe12A('bloqueado'));
});

for (const [primera, segunda] of [['A', 'B'], ['B', 'A']]) {
  test(`HU-02.3 da prioridad a ${primera} cuando su solicitud llega antes que la de ${segunda}`, async (t) => {
    const registradaLaPrimera = diferida();
    const registradaLaSegunda = diferida();
    const reanudarLaPrimera = diferida();
    const demoraEnLaCola = 1_000;
    const escenario = await abrirEscenario(t, {
      async alRegistrarInicioDePago({ sesion, vueloId, asientoId }) {
        if (vueloId !== 'V001' || asientoId !== '12A') return;
        if (sesion === primera) {
          registradaLaPrimera.resolve();
          await reanudarLaPrimera.promise;
        } else if (sesion === segunda) {
          registradaLaSegunda.resolve();
        }
      },
    });
    assert.equal(estadoDe12A(await leerAsientos(escenario)), 'disponible');

    const primeraRespuesta = iniciarPago(escenario, primera);
    let segundaRespuesta;
    try {
      await Promise.race([
        registradaLaPrimera.promise,
        primeraRespuesta.then(() => assert.fail('La primera solicitud debe quedar registrada antes de continuar.')),
      ]);
      segundaRespuesta = iniciarPago(escenario, segunda);
      await Promise.race([
        registradaLaSegunda.promise,
        segundaRespuesta.then(() => assert.fail('La segunda solicitud debe quedar registrada antes de responder.')),
      ]);
      escenario.avanzar(demoraEnLaCola);
    } finally {
      reanudarLaPrimera.resolve();
      await Promise.allSettled(segundaRespuesta ? [primeraRespuesta, segundaRespuesta] : [primeraRespuesta]);
    }

    const [ganadora, posterior] = await Promise.all([primeraRespuesta, segundaRespuesta]);
    assert.equal(ganadora.estado, 201);
    assert.equal(ganadora.cuerpo.vueloId, 'V001');
    assert.equal(ganadora.cuerpo.asientoId, '12A');
    assert.equal(ganadora.cuerpo.estado, 'bloqueado');
    assert.equal(Date.parse(ganadora.cuerpo.venceEn), fechaInicial + demoraEnLaCola + diezMinutos);
    assert.equal(posterior.estado, 409);
    assert.equal(posterior.cuerpo.codigo, 'ASIENTO_NO_DISPONIBLE');
    assert.equal(posterior.cuerpo.asientoId, '12A');
    assert.equal(posterior.cuerpo.estado, 'bloqueado');
    const bloqueos = await escenario.leerBloqueosActivos('V001', '12A');
    assert.deepEqual(bloqueos.map(({ bloqueoId }) => bloqueoId), [ganadora.cuerpo.bloqueoId]);
  });
}

test('HU-02.4 libera al cumplir 10 minutos y difunde la disponibilidad', async (t) => {
  const escenario = await abrirEscenario(t);
  await obtenerBloqueo(escenario, 'A');
  const eventos = await abrirEventos(t, escenario, 'B');
  escenario.avanzar(diezMinutos - 1);
  await escenario.procesarVencimientos();
  assert.equal(estadoDe12A(await leerAsientos(escenario)), 'bloqueado');

  escenario.avanzar(1);
  await escenario.procesarVencimientos();
  assert.equal(estadoDe12A(await leerAsientos(escenario)), 'disponible');
  await eventos.esperar('asiento.actualizado', actualizacionDe12A('disponible'));
});

for (const umbral of [umbralInactividadDePrueba, 3 * 60_000]) {
  test(`HU-02.5 libera y emite disponibilidad tras ${umbral / 60_000} minutos de inactividad simulada`, async (t) => {
    const escenario = await abrirEscenario(t, { inactividadMaximaMs: umbral });
    const bloqueoId = await obtenerBloqueo(escenario, 'A');
    const eventos = await abrirEventos(t, escenario, 'B');

    escenario.avanzar(umbral - 1);
    await escenario.procesarVencimientos();
    assert.equal(estadoDe12A(await leerAsientos(escenario)), 'bloqueado');

    escenario.avanzar(1);
    await escenario.procesarVencimientos();
    assert.equal(estadoDe12A(await leerAsientos(escenario)), 'disponible');
    assert.deepEqual(await escenario.leerBloqueosActivos('V001', '12A'), []);
    await eventos.esperar('asiento.actualizado', actualizacionDe12A('disponible'));
    assert.notEqual(await obtenerBloqueo(escenario, 'B'), bloqueoId);
  });
}

test('HU-03.1 confirma el bloqueo vigente y devuelve códigos distintos por reserva', async (t) => {
  const escenario = await abrirEscenario(t);
  const primerBloqueo = await obtenerBloqueo(escenario, 'A');
  const primerCodigo = await confirmarReserva(escenario, 'A', primerBloqueo);
  assert.equal(estadoDe12A(await leerAsientos(escenario)), 'ocupado');

  const segundoBloqueo = await obtenerBloqueo(escenario, 'B', '12B');
  const segundoCodigo = await confirmarReserva(escenario, 'B', segundoBloqueo);
  assert.notEqual(primerCodigo, segundoCodigo);
});

test('HU-03.3 dos confirmaciones simultáneas dejan una sola reserva confirmada', async (t) => {
  const escenario = await abrirEscenario(t);
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  const respuestas = await Promise.all([
    confirmarPago(escenario, 'A', bloqueoId),
    confirmarPago(escenario, 'A', bloqueoId),
  ]);
  const aceptadas = respuestas.filter(({ estado }) => estado >= 200 && estado < 300);
  assert.ok(aceptadas.length >= 1, 'Al menos una solicitud válida debe confirmar la reserva.');
  const reservas = await escenario.leerReservasConfirmadas('V001', '12A');
  assert.equal(reservas.length, 1);
  for (const respuesta of aceptadas) {
    assert.equal(respuesta.cuerpo.codigoReserva, reservas[0].codigoReserva);
  }
  assert.equal(estadoDe12A(await leerAsientos(escenario)), 'ocupado');
});

test('HU-04.1 al bloquear baja disponibles y sube bloqueados', async (t) => {
  const escenario = await abrirEscenario(t);
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 3, bloqueados: 0, ocupados: 0 });
  await obtenerBloqueo(escenario, 'A');
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 2, bloqueados: 1, ocupados: 0 });
});

test('HU-04.2 al vencer un bloqueo se liberan los conteos', async (t) => {
  const escenario = await abrirEscenario(t);
  await obtenerBloqueo(escenario, 'A');
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 2, bloqueados: 1, ocupados: 0 });
  escenario.avanzar(diezMinutos);
  await escenario.procesarVencimientos();
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 3, bloqueados: 0, ocupados: 0 });
});

test('HU-04.2 al liberar por inactividad disminuye bloqueados y aumenta disponibles', async (t) => {
  const escenario = await abrirEscenario(t, { inactividadMaximaMs: umbralInactividadDePrueba });
  await obtenerBloqueo(escenario, 'A');
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 2, bloqueados: 1, ocupados: 0 });

  escenario.avanzar(umbralInactividadDePrueba);
  await escenario.procesarVencimientos();
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 3, bloqueados: 0, ocupados: 0 });
});

test('HU-04.3 al confirmar baja bloqueados y sube ocupados', async (t) => {
  const escenario = await abrirEscenario(t);
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 2, bloqueados: 1, ocupados: 0 });
  await confirmarReserva(escenario, 'A', bloqueoId);
  assert.deepEqual(await leerOcupacion(escenario), { disponibles: 2, bloqueados: 0, ocupados: 1 });
});

test('el bloqueo agrupado y el individual respetan ambos órdenes de admisión', async (t) => {
  for (const ganaGrupo of [false, true]) {
    await t.test(ganaGrupo ? 'grupo llega primero' : 'individual llega primero', async (t) => {
      const { asignaciones, prepararViaje, operarViaje } = await import('../../test/support/viajes.mjs');
      const { consulta } = await import('../../test/support/api.mjs');
      const { diferida } = await import('../../test/support/entorno.mjs');
      const primero = diferida();
      const segundo = diferida();
      const continuar = diferida();
      const escenario = await crearEscenario({ nacional: true, alRegistrarInicioDePago({ sesion }) {
        if (sesion === (ganaGrupo ? 'A' : 'B')) { primero.resolve(); return continuar.promise; }
        segundo.resolve();
      } });
      t.after(() => { continuar.resolve(); return escenario.cerrar(); });
      const ruta = await prepararViaje(escenario);
      const lote = () => operarViaje(escenario, 'A', ruta + '/bloqueos', 'POST', { asignaciones });
      const individual = () => consulta(escenario, '/api/vuelos/DEMO-BM-01/asientos/12A/bloqueos',
        { method: 'POST', headers: escenario.cabecerasSesion('B') });
      if (!ganaGrupo) {
        // El rojo falla inmediatamente si todavía no existe la operación de grupo.
        const incompatible = await operarViaje(escenario, 'A', ruta + '/bloqueos', 'POST', { asignaciones: [] });
        assert.equal(incompatible.estado, 400);
      }
      const primeraSolicitud = (ganaGrupo ? lote : individual)();
      await Promise.race([primero.promise, primeraSolicitud.then((r) => assert.fail('no registró el primer turno: ' + r.estado))]);
      const segundaSolicitud = (ganaGrupo ? individual : lote)();
      await segundo.promise;
      continuar.resolve();
      const [alta, conflicto] = await Promise.all([primeraSolicitud, segundaSolicitud]);
      assert.equal(alta.estado, 201);
      assert.equal(conflicto.estado, 409);
      assert.equal(conflicto.cuerpo.asientoId, '12A');
      assert.equal((await escenario.leerBloqueosActivos('DEMO-MB-01', '2B')).length, ganaGrupo ? 1 : 0);
    });
  }
});

test('el primer aviso del lote se observa después de persistir las cuatro plazas', async (t) => {
  const { prepararViaje, operarViaje, asignaciones } = await import('../../test/support/viajes.mjs');
  const escenario = await crearEscenario({ nacional: true });
  t.after(() => escenario.cerrar());
  const ruta = await prepararViaje(escenario);
  const eventos = await abrirEventos(t, escenario, 'B', 'DEMO-BM-01');
  const notificado = eventos.esperar('asiento.actualizado', (a) => a.estado === 'bloqueado').then(async () => {
    for (const plaza of asignaciones) assert.equal((await escenario.leerBloqueosActivos(plaza.vueloId, plaza.asientoId)).length, 1);
  });
  const alta = await operarViaje(escenario, 'A', ruta + '/bloqueos', 'POST', { asignaciones });
  assert.equal(alta.estado, 201);
  await notificado;
});
