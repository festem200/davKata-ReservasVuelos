import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consulta } from '../../test/support/api.mjs';
import { crearEscenario, fechaInicial } from '../../test/support/entorno.mjs';

const buscar = (escenario, fecha, origen = 'BOG', destino = 'MDE') =>
  consulta(escenario, '/api/vuelos?' + new URLSearchParams({ origen, destino, fecha }));

test('el catálogo sugiere aeropuertos, acota destinos y verifica la capacidad del grupo', async (t) => {
  const escenario = await crearEscenario({ nacional: true });
  t.after(() => escenario.cerrar());
  for (const q of ['Bogota', 'BOG', 'El Dorado']) {
    const resultado = await consulta(escenario, '/api/aeropuertos?' + new URLSearchParams({ q }));
    assert.equal(resultado.estado, 200);
    assert.deepEqual(resultado.cuerpo.map(({ codigo }) => codigo), ['BOG']);
  }
  const desdeMedellin = await consulta(escenario, '/api/aeropuertos/MDE/destinos');
  assert.deepEqual(desdeMedellin.cuerpo.map(({ codigo }) => codigo).sort(), ['BOG', 'CTG']);
  const filtros = '/api/vuelos?origen=BOG&destino=MDE&fecha=2026-12-15&pasajeros=2';
  const resultados = await consulta(escenario, filtros);
  assert.ok(resultados.cuerpo.every((vuelo) => vuelo.elegible && vuelo.duracionMinutos > 0));
  const sinCupo = await consulta(escenario, filtros.replace('pasajeros=2', 'pasajeros=100'));
  assert.ok(sinCupo.cuerpo.length && sinCupo.cuerpo.every((vuelo) => !vuelo.elegible));
  const invalida = await consulta(escenario, filtros.replace('destino=MDE', 'destino=BOG'));
  assert.deepEqual([invalida.estado, invalida.cuerpo.campos], [400, ['destino']]);
});

test('el calendario de origen admite hoy y filtra salidas pasadas del mismo día', async (t) => {
  const escenario = await crearEscenario({
    modificarDatos(datos) {
      datos.vuelos.push({
        ...datos.vuelos[0], id: 'V005',
        salida: '2026-12-18T12:00:00Z', llegada: '2026-12-18T13:00:00Z',
      });
    },
  });
  t.after(() => escenario.cerrar());
  escenario.avanzar(Date.parse('2026-12-18T03:00:00Z') - fechaInicial);
  assert.equal((await buscar(escenario, '2026-12-16')).cuerpo.codigo, 'FECHA_PASADA');
  assert.deepEqual(await buscar(escenario, '2026-12-17'), { estado: 200, cuerpo: [] });
  assert.equal((await buscar(escenario, '2026-02-31')).cuerpo.codigo, 'ENTRADA_INVALIDA');

  escenario.avanzar(10 * 3_600_000);
  const hoy = await buscar(escenario, '2026-12-18');
  assert.equal(hoy.estado, 200);
  assert.deepEqual(hoy.cuerpo.map(({ id, fecha, zonaHorariaOrigen }) => ({ id, fecha, zonaHorariaOrigen })), [
    { id: 'V001', fecha: '2026-12-18', zonaHorariaOrigen: 'America/Bogota' },
  ]);
  assert.deepEqual((await buscar(escenario, '2026-12-18', 'BOG', 'CTG')).cuerpo.map(({ id }) => id), ['V003']);
});

test('el canal general publica el estado persistido de un vuelo', async (t) => {
  const escenario = await crearEscenario();
  t.after(() => escenario.cerrar());
  const abortar = new AbortController();
  try {
    const stream = await fetch(escenario.url + '/api/vuelos/eventos', {
      signal: AbortSignal.any([abortar.signal, AbortSignal.timeout(3_000)]),
    });
    assert.equal(stream.status, 200);
    assert.match(stream.headers.get('content-type'), /^text\/event-stream/);
    await escenario.cambiarEstadoVuelo('V001', 'cancelado');
    const lectura = await buscar(escenario, '2026-12-18');
    assert.equal(lectura.cuerpo[0].estado, 'cancelado');
    let recibido = '';
    for await (const parte of stream.body.pipeThrough(new TextDecoderStream())) {
      recibido += parte;
      if (recibido.includes('event: vuelo.actualizado\n') && recibido.includes('"estado":"cancelado"')) break;
    }
    assert.match(recibido, /data: \{"vueloId":"V001","estado":"cancelado"\}\n\n/);
  } finally {
    abortar.abort();
  }
});
