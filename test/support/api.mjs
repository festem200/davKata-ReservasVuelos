import assert from 'node:assert/strict';

const vuelo = '/api/vuelos/V001';

export async function consulta(escenario, ruta, opciones = {}) {
  const respuesta = await fetch(new URL(ruta, escenario.url), {
    ...opciones,
    signal: AbortSignal.timeout(5_000),
  });
  return { estado: respuesta.status, cuerpo: await respuesta.json() };
}

export async function leerAsientos(escenario) {
  const respuesta = await consulta(escenario, `${vuelo}/asientos`);
  assert.equal(respuesta.estado, 200, 'El mapa inicial debe estar disponible.');
  return respuesta.cuerpo;
}

export async function leerOcupacion(escenario) {
  const respuesta = await consulta(escenario, `${vuelo}/ocupacion`, { headers: await escenario.cabecerasAdmin() });
  assert.equal(respuesta.estado, 200, 'La ocupación del vuelo debe estar disponible.');
  return respuesta.cuerpo;
}

export function iniciarPago(escenario, sesion, asientoId = '12A') {
  return consulta(escenario, `${vuelo}/asientos/${asientoId}/bloqueos`, {
    method: 'POST',
    headers: escenario.cabecerasSesion(sesion),
  });
}

export function confirmarPago(escenario, sesion, bloqueoId) {
  return consulta(escenario, `/api/bloqueos/${bloqueoId}/confirmacion`, {
    method: 'POST',
    headers: { ...escenario.cabecerasSesion(sesion), 'content-type': 'application/json' },
    body: JSON.stringify({ pagoFicticio: true }),
  });
}

export async function obtenerBloqueo(escenario, sesion, asientoId) {
  const respuesta = await iniciarPago(escenario, sesion, asientoId);
  assert.equal(respuesta.estado, 201, 'El inicio de pago debe crear un bloqueo.');
  assert.ok(respuesta.cuerpo.bloqueoId, 'El inicio de pago debe devolver el identificador del bloqueo.');
  return respuesta.cuerpo.bloqueoId;
}

export async function abrirEventos(t, escenario, sesion, vueloId = 'V001') {
  const conexion = new AbortController();
  t.after(() => conexion.abort());
  const respuesta = await fetch(new URL(`/api/vuelos/${encodeURIComponent(vueloId)}/eventos`, escenario.url), {
    headers: { ...escenario.cabecerasSesion(sesion), accept: 'text/event-stream' },
    signal: AbortSignal.any([conexion.signal, AbortSignal.timeout(5_000)]),
  });
  assert.equal(respuesta.status, 200, 'El vuelo debe admitir una suscripción SSE.');
  assert.match(respuesta.headers.get('content-type') ?? '', /^text\/event-stream\b/);

  const lector = respuesta.body.pipeThrough(new TextDecoderStream()).getReader();
  return { esperar: (tipo, coincide) => esperarEvento(lector, tipo, coincide) };
}

async function esperarEvento(lector, tipo, coincide) {
  let pendientes = '';
  let evento = '';
  let datos = [];
  for (;;) {
    const fragmento = await lector.read();
    assert.ok(!fragmento.done, `El canal SSE se cerró antes de enviar ${tipo}.`);
    pendientes += fragmento.value;
    let nuevaLinea = pendientes.indexOf('\n');
    while (nuevaLinea !== -1) {
      const linea = pendientes.slice(0, nuevaLinea).replace(/\r$/, '');
      pendientes = pendientes.slice(nuevaLinea + 1);
      nuevaLinea = pendientes.indexOf('\n');

      if (linea.startsWith('event:')) evento = linea.slice(6).trimStart();
      if (linea.startsWith('data:')) datos.push(linea.slice(5).trimStart());
      if (linea === '') {
        if (evento === tipo && datos.length > 0) {
          const resultado = JSON.parse(datos.join('\n'));
          if (coincide(resultado)) return resultado;
        }
        evento = '';
        datos = [];
      }
    }
  }
}
