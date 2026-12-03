import assert from 'node:assert/strict';
import { test } from 'node:test';
import { consulta } from '../../test/support/api.mjs';
import { crearEscenario, fechaInicial } from '../../test/support/entorno.mjs';

const buscar = (escenario, fecha, origen = 'BOG', destino = 'MDE') =>
  consulta(escenario, '/api/vuelos?' + new URLSearchParams({ origen, destino, fecha }));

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
