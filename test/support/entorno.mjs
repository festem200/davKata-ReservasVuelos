import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { once } from 'node:events';
import colombia from '../../docs/specs/reservas-vuelos/incrementos/experiencia-nacional/fixtures/colombia.json' with { type: 'json' };

export const fechaInicial = Date.parse('2026-12-15T15:00:00Z');
export const diezMinutos = 10 * 60 * 1000;
export const umbralInactividadDePrueba = 2 * 60 * 1000;

const vueloDePrueba = {
  id: 'V001', origen: 'BOG', destino: 'MDE', fecha: '2026-12-18',
  salida: '2026-12-18T14:00:00Z', llegada: '2026-12-18T15:00:00Z',
  tarifa: { monto: 180000, moneda: 'COP' }, estado: 'programado',
};

const datosDePrueba = {
  vuelos: [
    vueloDePrueba,
    { ...vueloDePrueba, id: 'V002', origen: 'CLO' },
    { ...vueloDePrueba, id: 'V003', destino: 'CTG' },
    {
      ...vueloDePrueba, id: 'V004', fecha: '2026-12-19',
      salida: '2026-12-19T14:00:00Z', llegada: '2026-12-19T15:00:00Z',
    },
  ],
  asientos: ['12A', '12B', '12C'].map((asientoId) => ({
    vueloId: 'V001', asientoId, estado: 'disponible',
  })),
};

const adaptador = new URL('../../backend/test/adaptador.ts', import.meta.url);

export async function crearEscenario({ alRegistrarInicioDePago, inactividadMaximaMs = null, modificarDatos,
  nacional = false, vigenciaAdminMs } = {}) {
  let instante = nacional ? Date.parse(colombia.reloj) : fechaInicial;
  const datos = structuredClone(datosDePrueba);
  modificarDatos?.(datos);
  const entorno = existsSync(adaptador)
    ? await (await import(adaptador)).crearEntornoDePruebas({
      datos: structuredClone(datos),
      ahora: () => instante,
      alRegistrarInicioDePago,
      inactividadMaximaMs,
      nacional,
      vigenciaAdminMs,
    })
    : await servidorSinAplicacion();

  return {
    ...entorno,
    datos,
    avanzar: (milisegundos) => { instante += milisegundos; },
  };
}

async function servidorSinAplicacion() {
  const servidor = createServer((_solicitud, respuesta) => {
    respuesta.writeHead(501, { 'content-type': 'application/json' });
    respuesta.end(JSON.stringify({ mensaje: 'La aplicación aún está por implementar.' }));
  });
  servidor.listen(0, '127.0.0.1');
  await once(servidor, 'listening');

  return {
    url: `http://127.0.0.1:${servidor.address().port}`,
    cabecerasSesion: () => ({}),
    opcionesNavegador: () => ({}),
    cerrar: () => new Promise((resolve) => servidor.close(resolve)),
  };
}

export async function cargarModulo(url, nombre) {
  assert.ok(existsSync(url), `${nombre} aún está por implementar.`);
  return import(url);
}

export async function instalarCabinaComercial(entorno, vueloId) {
  await entorno.conClienteDePruebas(async (cliente) => {
    await cliente.query("UPDATE vuelos SET configuracion_cabina_id='A320-180' WHERE vuelo_id=$1", [vueloId]);
    await cliente.query(`
      INSERT INTO asientos (vuelo_id, asiento_id)
      SELECT $1, fila::text || columna FROM configuraciones_cabina
      CROSS JOIN LATERAL unnest(filas) AS f(fila)
      CROSS JOIN LATERAL unnest(columnas) AS c(columna)
      WHERE id='A320-180' ON CONFLICT DO NOTHING
    `, [vueloId]);
  });
}

export function diferida() {
  return Promise.withResolvers();
}
