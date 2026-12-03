import type { Pool } from 'pg';
import type { Aeropuerto } from '../../../shared/contratos.ts';
import { ErrorPublico } from '../http/errores.ts';

function normalizar(texto: string) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

export async function consultarCatalogo(pool: Pool, consulta: unknown, origen?: string, incluirDestinos = false) {
  if (consulta !== undefined && (typeof consulta !== 'string' || consulta.length > 100)) {
    throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['q'] });
  }
  if (origen && !/^[A-Z]{3}$/.test(origen)) throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['origen'] });
  const { rows } = await pool.query<Aeropuerto>(`
    SELECT a.codigo, a.nombre, a.ciudad_servida AS "ciudadServida", a.municipio
    FROM aeropuertos a
    WHERE a.pais = 'CO' AND EXISTS (
      SELECT 1 FROM rutas_nacionales r
      WHERE ($1::text IS NULL AND (r.origen=a.codigo OR ($2::boolean AND r.destino=a.codigo)))
        OR (r.origen=$1 AND r.destino=a.codigo)
    )
    ORDER BY a.ciudad_servida, a.codigo
  `, [origen ?? null, incluirDestinos]);
  const texto = normalizar(typeof consulta === 'string' ? consulta.trim() : '');
  return rows.filter((a) => [a.codigo, a.nombre, a.ciudadServida, a.municipio]
    .some((campo) => campo && normalizar(campo).includes(texto)));
}
