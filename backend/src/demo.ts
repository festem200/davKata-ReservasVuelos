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
    const { rows: [resumen] } = await cliente.query<{ mes: string; vuelos: number; nuevos: number; cabinasAmpliadas: number }>(`
      WITH mes_demo AS (
        SELECT coalesce($1::date, date_trunc('month', now() AT TIME ZONE 'America/Bogota')::date) AS inicio
      ), dias AS (
        SELECT generate_series(inicio, inicio + interval '1 month' - interval '1 day', interval '1 day')::date AS fecha
        FROM mes_demo
      ), plantilla (origen, destino, prefijo, hora, monto, minutos) AS (
        VALUES
          ('BOG','MDE','M101',time '08:30',180000,60),
          ('BOG','MDE','M102',time '12:00',195000,60),
          ('BOG','MDE','M103',time '17:15',210000,60),
          ('MDE','BOG','M201',time '09:10',180000,60),
          ('MDE','BOG','M202',time '13:40',195000,60),
          ('MDE','BOG','M203',time '19:00',210000,60),
          ('BOG','CTG','C101',time '07:20',215000,90),
          ('BOG','CTG','C102',time '13:30',245000,90),
          ('BOG','CTG','C103',time '18:25',265000,90),
          ('CTG','BOG','C201',time '09:30',215000,90),
          ('CTG','BOG','C202',time '14:15',245000,90),
          ('CTG','BOG','C203',time '20:10',265000,90),
          ('BOG','CLO','L101',time '08:00',160000,65),
          ('BOG','CLO','L102',time '13:00',175000,65),
          ('BOG','CLO','L103',time '18:00',190000,65),
          ('CLO','BOG','L201',time '09:30',160000,65),
          ('CLO','BOG','L202',time '14:30',175000,65),
          ('CLO','BOG','L203',time '19:40',190000,65),
          ('MDE','CTG','N101',time '08:15',170000,75),
          ('MDE','CTG','N102',time '12:50',190000,75),
          ('MDE','CTG','N103',time '17:40',210000,75),
          ('CTG','MDE','N201',time '10:00',170000,75),
          ('CTG','MDE','N202',time '14:30',190000,75),
          ('CTG','MDE','N203',time '19:30',210000,75)
      ), horarios AS (
        SELECT prefijo || '-' || to_char(fecha, 'YYYYMMDD') AS vuelo_id, p.*,
          (fecha + hora) AT TIME ZONE a.zona_horaria AS salida
        FROM dias CROSS JOIN plantilla p JOIN aeropuertos a ON a.codigo=p.origen
      ), horarios_legados AS (
        SELECT prefijo || '-' || to_char(fecha - 1, 'YYYYMMDD') AS vuelo_id,
          'BOG' AS origen, destino, (fecha + hora) AT TIME ZONE 'America/Bogota' AS salida
        FROM dias CROSS JOIN (VALUES
          ('D101','MDE',time '09:00'),
          ('D102','MDE',time '15:00'),
          ('D201','CTG',time '11:00')
        ) AS legado(prefijo,destino,hora)
      ), configuracion AS (
        SELECT id, filas, columnas FROM configuraciones_cabina WHERE id='A320-180'
      ), vuelos_nuevos AS (
        INSERT INTO vuelos (vuelo_id, origen, destino, salida, llegada, monto_tarifa, moneda, estado, configuracion_cabina_id)
        SELECT vuelo_id, origen, destino, salida, salida + make_interval(mins => minutos), monto, 'COP', 'programado', id
        FROM horarios CROSS JOIN configuracion ON CONFLICT (vuelo_id) DO NOTHING
        RETURNING vuelo_id
      ), vuelos_previos AS (
        SELECT vuelo_id, origen, destino, salida FROM horarios
        UNION ALL SELECT vuelo_id, origen, destino, salida FROM horarios_legados
      ), cabinas_ampliadas AS (
        UPDATE vuelos v SET configuracion_cabina_id=c.id FROM vuelos_previos p CROSS JOIN configuracion c
        WHERE (v.vuelo_id, v.origen, v.destino, v.salida)=(p.vuelo_id, p.origen, p.destino, p.salida)
          AND (v.configuracion_cabina_id IS NULL OR v.configuracion_cabina_id IN ('CAB-A','CAB-B'))
          AND NOT EXISTS (
            SELECT 1 FROM asientos a WHERE a.vuelo_id=v.vuelo_id AND (
              a.fila IS NULL OR a.columna IS NULL OR NOT (a.fila=ANY(c.filas) AND a.columna=ANY(c.columnas))
            )
          )
        RETURNING v.vuelo_id
      ), destinos_de_carga AS (
        SELECT vuelo_id FROM vuelos_nuevos UNION ALL SELECT vuelo_id FROM cabinas_ampliadas
      ), plazas_nuevas AS (
        INSERT INTO asientos (vuelo_id, asiento_id)
        SELECT vuelo_id, fila::text || columna
        FROM destinos_de_carga CROSS JOIN configuracion
        CROSS JOIN LATERAL unnest(filas) AS filas_cabina(fila)
        CROSS JOIN LATERAL unnest(columnas) AS columnas_cabina(columna)
        ON CONFLICT (vuelo_id, asiento_id) DO NOTHING
      )
      SELECT to_char(inicio,'YYYY-MM') AS mes, (SELECT count(*)::int FROM horarios) AS vuelos,
        (SELECT count(*)::int FROM vuelos_nuevos) AS nuevos,
        (SELECT count(*)::int FROM cabinas_ampliadas) AS "cabinasAmpliadas" FROM mes_demo
    `, [mes ? mes + '-01' : null]);
    return resumen;
  });
  console.log('%s | %d salidas programadas (%d nuevas, %d cabinas anteriores ampliadas).',
    calendario.mes, calendario.vuelos, calendario.nuevos, calendario.cabinasAmpliadas);
} finally {
  await pool.end();
}
