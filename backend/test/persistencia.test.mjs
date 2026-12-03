import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import pg from 'pg';
import { cargarModulo } from '../../test/support/entorno.mjs';
import { crearBaseAislada } from './base-aislada.ts';

test('el catálogo y las cabinas migran sobre un vuelo con reserva emitida', async () => {
  const base = await crearBaseAislada();
  const pool = new pg.Pool(base.config);
  const archivos = ['001_inventario.sql', '002_bloqueos_reservas.sql'];
  try {
    await pool.query('CREATE TABLE migraciones (archivo text PRIMARY KEY)');
    for (const archivo of archivos) {
      await pool.query(await readFile(new URL('../db/migrations/' + archivo, import.meta.url), 'utf8'));
      await pool.query('INSERT INTO migraciones VALUES ($1)', [archivo]);
    }
    await pool.query(`
      INSERT INTO aeropuertos VALUES ('BOG','America/Bogota'), ('MDE','America/Bogota');
      INSERT INTO vuelos VALUES ('V-LEGADO','BOG','MDE','2026-12-18T14:00Z','2026-12-18T15:00Z',180000,'COP','programado');
      INSERT INTO asientos VALUES ('V-LEGADO','12A');
      INSERT INTO bloqueos VALUES ('00000000-0000-4000-8000-000000000001','V-LEGADO','12A',
        '00000000-0000-4000-8000-000000000095','2026-12-18T12:00Z','2026-12-18T12:10Z',
        '2026-12-18T12:00Z',NULL,'consumido','2026-12-18T12:03Z');
      INSERT INTO reservas VALUES ('R-LEGADA','00000000-0000-4000-8000-000000000001','V-LEGADO','12A','2026-12-18T12:03Z');
    `);
    const { migrar } = await import('../src/infra/migraciones.ts');
    await migrar(pool);
    assert.deepEqual((await pool.query(`
      SELECT r.codigo_reserva, a.asiento_id, a.fila, a.columna, v.configuracion_cabina_id
      FROM reservas r JOIN asientos a USING(vuelo_id, asiento_id) JOIN vuelos v USING(vuelo_id)
    `)).rows, [{ codigo_reserva: 'R-LEGADA', asiento_id: '12A', fila: 12, columna: 'A', configuracion_cabina_id: null }]);
    const reservaAnterior = () => pool.query("SELECT referencia FROM reservas WHERE codigo_reserva='R-LEGADA'");
    const referencia = (await reservaAnterior()).rows[0].referencia;
    assert.match(referencia, /^\d{6}$/);
    await migrar(pool);
    assert.equal((await reservaAnterior()).rows[0].referencia, referencia);
    assert.equal((await pool.query('SELECT count(*)::int AS total FROM rutas_nacionales')).rows[0].total, 0);
    await assert.rejects(pool.query("UPDATE vuelos SET configuracion_cabina_id='NO EXISTE'"), { code: '23503' });
  } finally {
    await pool.end();
    await base.cerrar();
  }
});

test('las migraciones crean y protegen el inventario, los bloqueos y las reservas', async () => {
  const base = await crearBaseAislada();
  const pool = new pg.Pool(base.config);
  const query = pool.query.bind(pool);
  const rechaza = (sql, code) => assert.rejects(query(sql), { code });
  try {
    const tablas = await query('SELECT count(*)::int AS total FROM pg_tables WHERE schemaname = current_schema()');
    assert.equal(tablas.rows[0].total, 0);
    const { migrar } = await cargarModulo(new URL('../src/infra/migraciones.ts', import.meta.url), 'El ejecutor de migraciones');
    await Promise.all([migrar(pool), migrar(pool)]);
    const tipos = await query(`SELECT table_name, column_name, data_type FROM information_schema.columns
      WHERE table_schema = current_schema() AND table_name IN ('vuelos','bloqueos','reservas')
        AND column_name IN ('salida', 'monto_tarifa', 'vence_en', 'confirmada_en')
      ORDER BY column_name`);
    assert.deepEqual(tipos.rows.map(({ column_name, data_type }) => [column_name, data_type]), [
      ['confirmada_en', 'timestamp with time zone'], ['monto_tarifa', 'numeric'],
      ['salida', 'timestamp with time zone'], ['vence_en', 'timestamp with time zone'],
    ]);
    await query("INSERT INTO aeropuertos VALUES ('BOG','America/Bogota'), ('MDE','America/Bogota')");
    await rechaza("INSERT INTO aeropuertos VALUES ('BOG','America/Bogota')", '23505');
    const vuelo = "'V1','BOG','MDE','2026-12-18T14:00Z','2026-12-18T15:00Z',180000,'COP'";
    await rechaza(`INSERT INTO vuelos VALUES (${vuelo},'otro')`, '23514');
    await query(`INSERT INTO vuelos VALUES (${vuelo},'programado')`);
    await rechaza("INSERT INTO asientos VALUES ('fuera','12A')", '23503');
    await query("INSERT INTO asientos VALUES ('V1','12A'), ('V1','12B')");
    await rechaza("INSERT INTO asientos VALUES ('V1','12A')", '23505');

    const crearBloqueo = (id, asiento, estado, finalizado = 'NULL') => `INSERT INTO bloqueos VALUES
      ('00000000-0000-4000-8000-00000000000${id}','V1','${asiento}','00000000-0000-4000-8000-000000000095',
       '2026-12-18T12:00Z','2026-12-18T12:10Z','2026-12-18T12:00Z',NULL,'${estado}',${finalizado})`;
    await rechaza(crearBloqueo(1, '12A', 'otro'), '23514');
    await rechaza(crearBloqueo(1, '12Z', 'activo'), '23503');
    await query(crearBloqueo(1, '12A', 'activo'));
    await rechaza(crearBloqueo(2, '12A', 'activo'), '23505');
    await query("UPDATE bloqueos SET estado='consumido', finalizado_en='2026-12-18T12:03Z'");
    await query(crearBloqueo(2, '12A', 'consumido', "'2026-12-18T12:03Z'"));
    const reservar = (codigo, id, asiento) => `INSERT INTO reservas VALUES
      ('${codigo}','00000000-0000-4000-8000-00000000000${id}','V1','${asiento}','2026-12-18T12:03Z')`;
    await rechaza(reservar('R1', 1, '12B'), '23503');
    await query(reservar('R1', 1, '12A'));
    await rechaza(reservar('R2', 2, '12A'), '23505');
  } finally {
    await pool.end();
    await base.cerrar();
  }
});
