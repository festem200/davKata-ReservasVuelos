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
import { leerCabina } from '../src/vuelos/inventario.ts';
import { migrar } from '../src/infra/migraciones.ts';
import { enTransaccion } from '../src/infra/postgres.ts';
import { cargarCatalogoDemo } from '../src/vuelos/catalogo-demo.ts';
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
        count(DISTINCT salida)::int AS horarios, bool_and(moneda = 'COP' AND cupo = 180) AS planta_completa
      FROM vuelos v CROSS JOIN LATERAL (
        SELECT count(*) AS cupo FROM asientos a WHERE a.vuelo_id = v.vuelo_id
      ) inventario
      WHERE salida >= '2026-12-01T05:00Z' AND salida < '2027-01-01T05:00Z'
      GROUP BY origen, destino, fecha ORDER BY origen, destino, fecha
    `);
    const fechas = Array.from({ length: 31 }, (_, indice) =>
      '2026-12-' + String(indice + 1).padStart(2, '0'));
    for (const [origen, destino] of [
      ['BOG', 'MDE'], ['MDE', 'BOG'], ['BOG', 'CTG'], ['CTG', 'BOG'],
      ['BOG', 'CLO'], ['CLO', 'BOG'], ['MDE', 'CTG'], ['CTG', 'MDE'],
    ]) {
      const diasDeRuta = cobertura.filter((fila) => fila.origen === origen && fila.destino === destino);
      assert.deepEqual(diasDeRuta.map((fila) => fila.fecha), fechas, origen + ' a ' + destino);
      assert.ok(diasDeRuta.every((fila) => fila.horarios >= 3 && fila.planta_completa), origen + ' a ' + destino);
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
    assert.ok(vuelos.every(({ asientos }) => asientos === 180));
    const cabina = await leerCabina(pool, 'M201-20261231', Date.parse('2026-12-01T05:00Z'));
    assert.equal(cabina.modelo, 'Airbus A320');
    assert.deepEqual(cabina.filas, Array.from({ length: 30 }, (_, i) => i + 1));
    assert.deepEqual(cabina.columnas, ['A', 'B', 'C', 'D', 'E', 'F']);
    assert.deepEqual(cabina.pasillos, [3]);
    assert.ok(cabina.plazas.some(({ asientoId }) => asientoId === '30F'));
    const vueloId = vuelos[0].vuelo_id;
    await pool.query("UPDATE vuelos SET estado = 'retrasado' WHERE vuelo_id = $1", [vueloId]);
    const ahora = () => Date.parse('2026-12-01T12:00:00Z');
    const sesion = randomUUID();
    const iniciarPago = servicioDeBloqueos({ pool, ahora, inactividadMaximaMs: 180_000 });
    const { bloqueoId } = await iniciarPago(sesion, vueloId, '12A');
    const pago = servicioDePago(pool, ahora, () => {}, () => {});
    const boleto = await pago.confirmar(bloqueoId, sesion);
    await pool.query("UPDATE rutas_nacionales SET fuente=fuente - 'periodoHistorico' WHERE origen='BOG' AND destino='CLO'");
    await Promise.all([cargar('2026-12'), cargar('2026-12')]);
    const { rows: [rutaActualizada] } = await pool.query(
      "SELECT fuente->'periodoHistorico' AS periodo FROM rutas_nacionales WHERE origen='BOG' AND destino='CLO'");
    assert.deepEqual(rutaActualizada.periodo, { desde: '2024-01', hasta: '2024-12' });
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

test('la cabina comercial amplía vuelos de demo anteriores y conserva su reserva y su bloqueo', async () => {
  const base = await crearBaseAislada();
  const pool = new pg.Pool(base.config);
  const url = new URL(base.config.connectionString);
  url.searchParams.set('options', base.config.options);
  try {
    await migrar(pool);
    await enTransaccion(pool, cargarCatalogoDemo);
    await pool.query(`
      INSERT INTO vuelos (vuelo_id, origen, destino, salida, llegada, monto_tarifa, moneda, estado, configuracion_cabina_id)
      VALUES ('D101-20261202','BOG','MDE','2026-12-03T14:00Z','2026-12-03T15:00Z',180000,'COP','retrasado',NULL),
        ('M201-20261203','MDE','BOG','2026-12-03T14:10Z','2026-12-03T15:10Z',180000,'COP','programado','CAB-B'),
        ('REGISTRO-PREVIO','BOG','MDE','2026-12-03T14:00Z','2026-12-03T15:00Z',180000,'COP','programado',NULL);
      INSERT INTO asientos (vuelo_id, asiento_id) VALUES
        ('D101-20261202','12A'), ('M201-20261203','2A'), ('REGISTRO-PREVIO','12A');
    `);
    const ahora = () => Date.parse('2026-12-02T15:00Z');
    const sesion = randomUUID();
    const iniciarPago = servicioDeBloqueos({ pool, ahora, inactividadMaximaMs: 180_000 });
    const bloqueo = await iniciarPago(sesion, 'D101-20261202', '12A');
    const reserva = await servicioDePago(pool, ahora, () => {}, () => {}).confirmar(bloqueo.bloqueoId, sesion);
    const pendiente = await iniciarPago(sesion, 'M201-20261203', '2A');

    const cargar = () => ejecutar(process.execPath, [script, '2026-12'], { env: { ...process.env, DATABASE_URL: url.href } });
    await cargar();
    const recarga = await cargar();
    assert.match(recarga.stdout, /0 nuevas, 0 cabinas anteriores ampliadas/);
    const anterior = await leerCabina(pool, 'D101-20261202', ahora());
    const regreso = await leerCabina(pool, 'M201-20261203', ahora());
    assert.equal(anterior.plazas.length, 180);
    assert.equal(regreso.plazas.length, 180);
    assert.equal(anterior.plazas.find((p) => p.asientoId === '12A').estado, 'ocupado');
    assert.equal(regreso.plazas.find((p) => p.asientoId === '2A').estado, 'bloqueado');
    const verificacion = await pool.query(`
      SELECT r.codigo_reserva, v.estado FROM reservas r JOIN vuelos v USING(vuelo_id) WHERE r.bloqueo_id=$1
    `, [bloqueo.bloqueoId]);
    assert.deepEqual(verificacion.rows, [{ codigo_reserva: reserva.codigoReserva, estado: 'retrasado' }]);
    const vigente = await servicioDePago(pool, ahora, () => {}, () => {}).continuar(pendiente.bloqueoId, sesion);
    assert.equal(vigente.venceEn, pendiente.venceEn);
    assert.equal((await leerCabina(pool, 'REGISTRO-PREVIO', ahora())).plazas.length, 1);
  } finally {
    await pool.end();
    await base.cerrar();
  }
});
