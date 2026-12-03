import assert from 'node:assert/strict';
import { test } from 'node:test';
import pg from 'pg';
import { cargarModulo } from '../../test/support/entorno.mjs';
import { crearBaseAislada } from './base-aislada.ts';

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
      WHERE table_schema = current_schema() AND column_name IN ('salida', 'monto_tarifa', 'vence_en', 'confirmada_en')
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
