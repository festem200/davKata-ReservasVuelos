import { migrar } from './infra/migraciones.ts';
import { abrirPostgres, enTransaccion } from './infra/postgres.ts';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Configura DATABASE_URL con la base de la demo.');

const pool = abrirPostgres({ connectionString });
try {
  await migrar(pool);
  await enTransaccion(pool, async (cliente) => {
    await cliente.query(`
      INSERT INTO aeropuertos (codigo, zona_horaria)
      VALUES ('BOG','America/Bogota'), ('MDE','America/Bogota'), ('CTG','America/Bogota')
      ON CONFLICT (codigo) DO NOTHING
    `);
    const vuelos = await cliente.query<{ vuelo_id: string; salida: Date }>(`
      WITH calendario AS (
        SELECT date_trunc('day', now() AT TIME ZONE 'America/Bogota') AS hoy
      ), horarios AS (
        SELECT prefijo || '-' || to_char(hoy, 'YYYYMMDD') AS vuelo_id,
          destino, (hoy + anticipacion) AT TIME ZONE 'America/Bogota' AS salida, monto
        FROM calendario CROSS JOIN (VALUES
          ('D101', 'MDE', interval '1 day 9 hours', 180000),
          ('D102', 'MDE', interval '1 day 15 hours', 210000),
          ('D201', 'CTG', interval '1 day 11 hours', 260000)
        ) AS demo(prefijo, destino, anticipacion, monto)
      ), insertados AS (
        INSERT INTO vuelos (vuelo_id, origen, destino, salida, llegada, monto_tarifa, moneda, estado)
        SELECT vuelo_id, 'BOG', destino, salida, salida + interval '1 hour', monto, 'COP', 'programado'
        FROM horarios ON CONFLICT (vuelo_id) DO NOTHING RETURNING vuelo_id
      )
      SELECT vuelo_id, salida FROM horarios ORDER BY salida
    `);
    for (const { vuelo_id, salida } of vuelos.rows) {
      await cliente.query(`
        INSERT INTO asientos (vuelo_id, asiento_id)
        SELECT $1, asiento FROM unnest(ARRAY['12A','12B','12C','12D','12E','12F','13A','13B','13C']) AS lote(asiento)
        ON CONFLICT (vuelo_id, asiento_id) DO NOTHING
      `, [vuelo_id]);
      console.log('%s · %s', vuelo_id, salida.toISOString());
    }
  });
} finally {
  await pool.end();
}
