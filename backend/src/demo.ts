import { migrar } from './infra/migraciones.ts';
import { abrirPostgres, enTransaccion } from './infra/postgres.ts';

const [mes, ...otrosArgumentos] = process.argv.slice(2);
if (otrosArgumentos.length || (mes !== undefined && !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(mes))) {
  throw new Error('Usa un mes con formato AAAA-MM, por ejemplo 2026-12.');
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Configura DATABASE_URL con la base de la demo.');

const pool = abrirPostgres({ connectionString });
try {
  await migrar(pool);
  const vuelosMedellin = await enTransaccion(pool, async (cliente) => {
    await cliente.query(`
      INSERT INTO aeropuertos (codigo, zona_horaria)
      VALUES ('BOG','America/Bogota'), ('MDE','America/Bogota'), ('CTG','America/Bogota')
      ON CONFLICT (codigo) DO NOTHING
    `);
    const vuelos = await cliente.query<{ vuelo_id: string; destino: string; fecha: string }>(`
      WITH calendario AS (
        SELECT date_trunc('day', now() AT TIME ZONE 'America/Bogota') AS hoy
      ), mes_demo AS (
        SELECT coalesce($1::timestamp, date_trunc('month', hoy)) AS inicio FROM calendario
      ), dias AS (
        SELECT generate_series(inicio, inicio + interval '1 month' - interval '1 day', interval '1 day')::date AS fecha
        FROM mes_demo
      ), horarios AS (
        SELECT prefijo || '-' || to_char(fecha, 'YYYYMMDD') AS vuelo_id, 'MDE' AS destino, fecha,
          (fecha + hora) AT TIME ZONE 'America/Bogota' AS salida, monto
        FROM dias CROSS JOIN (VALUES
          ('M101', time '08:30', 180000),
          ('M102', time '12:00', 195000),
          ('M103', time '17:15', 210000)
        ) AS demo(prefijo, hora, monto)
        UNION ALL
        SELECT 'D201-' || to_char(hoy, 'YYYYMMDD'), 'CTG', (hoy + interval '1 day')::date,
          (hoy + interval '1 day 11 hours') AT TIME ZONE 'America/Bogota', 260000
        FROM calendario
      ), insertados AS (
        INSERT INTO vuelos (vuelo_id, origen, destino, salida, llegada, monto_tarifa, moneda, estado)
        SELECT vuelo_id, 'BOG', destino, salida, salida + interval '1 hour', monto, 'COP', 'programado'
        FROM horarios ON CONFLICT (vuelo_id) DO NOTHING RETURNING vuelo_id
      )
      SELECT vuelo_id, destino, fecha::text FROM horarios ORDER BY salida
    `, [mes ? mes + '-01' : null]);
    await cliente.query(`
      INSERT INTO asientos (vuelo_id, asiento_id)
      SELECT vuelo, asiento FROM unnest($1::text[]) AS vuelos(vuelo)
      CROSS JOIN unnest(ARRAY['12A','12B','12C','12D','12E','12F','13A','13B','13C']) AS lote(asiento)
      ON CONFLICT (vuelo_id, asiento_id) DO NOTHING
    `, [vuelos.rows.map(({ vuelo_id }) => vuelo_id)]);
    return vuelos.rows.filter(({ destino }) => destino === 'MDE');
  });
  console.log('BOG → MDE tiene %d salidas entre %s y %s a las 08:30, 12:00 y 17:15, hora de Bogotá.',
    vuelosMedellin.length, vuelosMedellin[0].fecha, vuelosMedellin.at(-1)?.fecha);
} finally {
  await pool.end();
}
