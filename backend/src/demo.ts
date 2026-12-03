import { migrar } from './infra/migraciones.ts';
import { abrirPostgres, enTransaccion } from './infra/postgres.ts';
import { cargarCatalogoDemo } from './vuelos/catalogo-demo.ts';

const [mes, ...otrosArgumentos] = process.argv.slice(2);
if (otrosArgumentos.length || (mes !== undefined && !/^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(mes))) {
  throw new Error('Usa un mes con formato AAAA-MM, por ejemplo 2026-12.');
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('Configura DATABASE_URL con la base de la demo.');

const pool = abrirPostgres({ connectionString });
try {
  await migrar(pool);
  const calendario = await enTransaccion(pool, async (cliente) => {
    await cliente.query("SELECT pg_advisory_xact_lock(hashtext('calendario-demo'), hashtext(current_schema()))");
    await cargarCatalogoDemo(cliente);
    const { rows: [resumen] } = await cliente.query<{ mes: string; vuelos: number; nuevos: number }>(`
      WITH mes_demo AS (
        SELECT coalesce($1::date, date_trunc('month', now() AT TIME ZONE 'America/Bogota')::date) AS inicio
      ), dias AS (
        SELECT generate_series(inicio, inicio + interval '1 month' - interval '1 day', interval '1 day')::date AS fecha
        FROM mes_demo
      ), plantilla (origen, destino, prefijo, hora, monto, minutos, cabina) AS (
        VALUES
          ('BOG','MDE','M101',time '08:30',180000,60,'CAB-A'),
          ('BOG','MDE','M102',time '12:00',195000,60,'CAB-A'),
          ('BOG','MDE','M103',time '17:15',210000,60,'CAB-A'),
          ('MDE','BOG','M201',time '09:10',180000,60,'CAB-B'),
          ('MDE','BOG','M202',time '13:40',195000,60,'CAB-B'),
          ('MDE','BOG','M203',time '19:00',210000,60,'CAB-B'),
          ('BOG','CTG','C101',time '07:20',215000,90,'CAB-A'),
          ('BOG','CTG','C102',time '13:30',245000,90,'CAB-A'),
          ('BOG','CTG','C103',time '18:25',265000,90,'CAB-A'),
          ('CTG','BOG','C201',time '09:30',215000,90,'CAB-B'),
          ('CTG','BOG','C202',time '14:15',245000,90,'CAB-B'),
          ('CTG','BOG','C203',time '20:10',265000,90,'CAB-B'),
          ('BOG','CLO','L101',time '08:00',160000,65,'CAB-A'),
          ('BOG','CLO','L102',time '13:00',175000,65,'CAB-A'),
          ('BOG','CLO','L103',time '18:00',190000,65,'CAB-A'),
          ('MDE','CTG','N101',time '08:15',170000,75,'CAB-B'),
          ('MDE','CTG','N102',time '12:50',190000,75,'CAB-B'),
          ('MDE','CTG','N103',time '17:40',210000,75,'CAB-B')
      ), horarios AS (
        SELECT prefijo || '-' || to_char(fecha, 'YYYYMMDD') AS vuelo_id, p.*,
          (fecha + hora) AT TIME ZONE a.zona_horaria AS salida
        FROM dias CROSS JOIN plantilla p JOIN aeropuertos a ON a.codigo=p.origen
      ), vuelos_nuevos AS (
        INSERT INTO vuelos (vuelo_id, origen, destino, salida, llegada, monto_tarifa, moneda, estado, configuracion_cabina_id)
        SELECT vuelo_id, origen, destino, salida, salida + make_interval(mins => minutos), monto, 'COP', 'programado', cabina
        FROM horarios ON CONFLICT (vuelo_id) DO NOTHING
        RETURNING vuelo_id, configuracion_cabina_id
      ), plazas_nuevas AS (
        INSERT INTO asientos (vuelo_id, asiento_id)
        SELECT vuelo_id, asiento FROM vuelos_nuevos
        CROSS JOIN LATERAL unnest(CASE configuracion_cabina_id
          WHEN 'CAB-A' THEN ARRAY['12A','12B','12C','12D','12E','12F','13A','13B','13C']
          ELSE ARRAY['2A','2B','2C','2D','3A','3B','3C','3D'] END) AS plazas(asiento)
      ), cabinas_anteriores AS (
        UPDATE vuelos v SET configuracion_cabina_id='CAB-A' FROM horarios h
        WHERE v.vuelo_id=h.vuelo_id AND h.origen='BOG' AND h.destino='MDE'
          AND v.origen=h.origen AND v.destino=h.destino AND v.configuracion_cabina_id IS NULL
          AND (SELECT array_agg(a.asiento_id ORDER BY a.asiento_id) FROM asientos a WHERE a.vuelo_id=v.vuelo_id)
            = ARRAY['12A','12B','12C','12D','12E','12F','13A','13B','13C']
      )
      SELECT to_char(inicio,'YYYY-MM') AS mes, (SELECT count(*)::int FROM horarios) AS vuelos,
        (SELECT count(*)::int FROM vuelos_nuevos) AS nuevos FROM mes_demo
    `, [mes ? mes + '-01' : null]);
    return resumen;
  });
  console.log('%s | %d salidas simuladas de seis rutas colombianas (%d nuevas).',
    calendario.mes, calendario.vuelos, calendario.nuevos);
} finally {
  await pool.end();
}
