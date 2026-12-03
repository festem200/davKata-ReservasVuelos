import type { PoolClient } from 'pg';
import colombia from './catalogo-demo.json' with { type: 'json' };

export async function cargarCatalogoDemo(cliente: PoolClient) {
  await cliente.query(`
    INSERT INTO aeropuertos (codigo, zona_horaria, nombre, ciudad_servida, municipio, pais)
    SELECT codigo, "zonaHoraria", nombre, "ciudadServida", municipio, pais
    FROM jsonb_to_recordset($1::jsonb) AS a(codigo text, "zonaHoraria" text, nombre text,
      "ciudadServida" text, municipio text, pais text)
    ON CONFLICT (codigo) DO UPDATE SET nombre=coalesce(aeropuertos.nombre, excluded.nombre),
      ciudad_servida=coalesce(aeropuertos.ciudad_servida, excluded.ciudad_servida),
      municipio=coalesce(aeropuertos.municipio, excluded.municipio),
      pais=coalesce(aeropuertos.pais, excluded.pais)
  `, [JSON.stringify(colombia.aeropuertos)]);
  await cliente.query(`
    INSERT INTO rutas_nacionales (origen, destino, fuente)
    SELECT origen, destino, $2::jsonb
    FROM jsonb_to_recordset($1::jsonb) AS rutas(origen text, destino text)
    ON CONFLICT (origen, destino) DO UPDATE
    SET fuente=rutas_nacionales.fuente || jsonb_build_object('periodoHistorico', excluded.fuente->'periodoHistorico')
    WHERE rutas_nacionales.fuente->>'url' = excluded.fuente->>'url'
      AND rutas_nacionales.fuente->'periodoHistorico' IS DISTINCT FROM excluded.fuente->'periodoHistorico'
  `, [JSON.stringify(colombia.rutas), JSON.stringify(colombia.procedencia)]);
  await cliente.query(`
    INSERT INTO configuraciones_cabina (id, filas, columnas, pasillos)
    VALUES ('CAB-A', ARRAY[12,13], ARRAY['A','B','C','D','E','F'], ARRAY[3]),
      ('CAB-B', ARRAY[2,3], ARRAY['A','B','C','D'], ARRAY[2])
    ON CONFLICT (id) DO NOTHING
  `);
}
