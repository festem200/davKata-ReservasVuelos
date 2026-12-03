import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import pg from 'pg';
import { servicioDePago } from '../src/reservas/pago.ts';
import { servicioDeBloqueos } from '../src/reservas/servicio.ts';
import { buscarVuelos } from '../src/vuelos/busqueda.ts';
import { crearBaseAislada } from './base-aislada.ts';

const ejecutar = promisify(execFile);
const script = fileURLToPath(new URL('../src/demo.ts', import.meta.url));

test('la demo carga tres horarios diarios en diciembre y conserva el inventario al repetir', async () => {
  const base = await crearBaseAislada();
  const pool = new pg.Pool(base.config);
  const url = new URL(base.config.connectionString);
  url.searchParams.set('options', base.config.options);
  const cargar = (mes) => ejecutar(process.execPath, [script, mes], {
    env: { ...process.env, DATABASE_URL: url.href },
  });

  try {
    await cargar('2026-12');
    const { rows: cobertura } = await pool.query(`
      SELECT origen, destino, (salida AT TIME ZONE 'America/Bogota')::date::text AS fecha,
        count(DISTINCT salida)::int AS horarios, bool_and(moneda = 'COP' AND cupo >= 2) AS elegible
      FROM vuelos v CROSS JOIN LATERAL (
        SELECT count(*) AS cupo FROM asientos a WHERE a.vuelo_id = v.vuelo_id
      ) inventario
      WHERE salida >= '2026-12-01T05:00Z' AND salida < '2027-01-01T05:00Z'
      GROUP BY origen, destino, fecha ORDER BY origen, destino, fecha
    `);
    const fechas = Array.from({ length: 31 }, (_, indice) =>
      '2026-12-' + String(indice + 1).padStart(2, '0'));
    for (const [origen, destino] of [
      ['BOG', 'MDE'], ['MDE', 'BOG'], ['BOG', 'CTG'], ['CTG', 'BOG'], ['BOG', 'CLO'], ['MDE', 'CTG'],
    ]) {
      const diasDeRuta = cobertura.filter((fila) => fila.origen === origen && fila.destino === destino);
      assert.deepEqual(diasDeRuta.map((fila) => fila.fecha), fechas, origen + ' a ' + destino);
      assert.ok(diasDeRuta.every((fila) => fila.horarios >= 3 && fila.elegible), origen + ' a ' + destino);
      const reloj = Date.parse('2026-12-01T05:00Z');
      for (const fecha of fechas) {
        const vuelos = await buscarVuelos(pool, { origen, destino, fecha, pasajeros: 2 }, reloj);
        assert.ok(vuelos.filter((vuelo) => vuelo.elegible).length >= 3, origen + ' a ' + destino + ' el ' + fecha);
      }
    }
    const ultimoDia = await buscarVuelos(pool, { origen: 'BOG', destino: 'MDE', fecha: '2026-12-31', pasajeros: 2 },
      Date.parse('2026-12-31T13:31Z'));
    assert.deepEqual(ultimoDia.map(({ id }) => id), ['M102-20261231', 'M103-20261231']);
    const antes = await pool.query('SELECT vuelo_id FROM vuelos ORDER BY vuelo_id');
    const { rows: dias } = await pool.query(`
      SELECT (salida AT TIME ZONE 'America/Bogota')::date::text AS fecha,
        array_agg(to_char(salida AT TIME ZONE 'America/Bogota', 'HH24:MI') ORDER BY salida) AS horarios
      FROM vuelos WHERE origen = 'BOG' AND destino = 'MDE'
      GROUP BY 1 ORDER BY 1
    `);
    assert.equal(dias.length, 31, 'Debe haber oferta para los 31 días de diciembre.');
    assert.deepEqual(dias.map(({ fecha }) => fecha), Array.from({ length: 31 },
      (_, indice) => '2026-12-' + String(indice + 1).padStart(2, '0')));
    for (const { horarios } of dias) assert.deepEqual(horarios, ['08:30', '12:00', '17:15']);

    const { rows: vuelos } = await pool.query(`
      SELECT v.vuelo_id, count(a.asiento_id)::int AS asientos
      FROM vuelos v LEFT JOIN asientos a USING (vuelo_id)
      WHERE v.origen = 'BOG' AND v.destino = 'MDE'
      GROUP BY v.vuelo_id ORDER BY v.vuelo_id
    `);
    assert.equal(vuelos.length, 93);
    assert.ok(vuelos.every(({ asientos }) => asientos === 9));
    const vueloId = vuelos[0].vuelo_id;
    await pool.query("UPDATE vuelos SET estado = 'retrasado' WHERE vuelo_id = $1", [vueloId]);
    const ahora = () => Date.parse('2026-12-01T12:00:00Z');
    const sesion = randomUUID();
    const iniciarPago = servicioDeBloqueos({ pool, ahora, inactividadMaximaMs: 180_000 });
    const { bloqueoId } = await iniciarPago(sesion, vueloId, '12A');
    const pago = servicioDePago(pool, ahora, () => {}, () => {});
    const boleto = await pago.confirmar(bloqueoId, sesion);
    await Promise.all([cargar('2026-12'), cargar('2026-12')]);
    const despues = await pool.query('SELECT vuelo_id FROM vuelos ORDER BY vuelo_id');
    assert.deepEqual(despues.rows, antes.rows);

    const { rows: [resultado] } = await pool.query(`
      SELECT count(*)::int AS total,
        count(*) FILTER (WHERE vuelo_id = $1 AND estado = 'retrasado')::int AS conservado
      FROM vuelos WHERE origen = 'BOG' AND destino = 'MDE'
    `, [vueloId]);
    assert.deepEqual(resultado, { total: 93, conservado: 1 });
    const { rows: reservas } = await pool.query('SELECT codigo_reserva FROM reservas WHERE vuelo_id = $1', [vueloId]);
    assert.deepEqual(reservas, [{ codigo_reserva: boleto.codigoReserva }]);
    await assert.rejects(cargar('2026-13'), /AAAA-MM/);
  } finally {
    await pool.end();
    await base.cerrar();
  }
});
