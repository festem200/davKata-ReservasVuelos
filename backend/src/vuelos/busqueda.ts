import type { Pool } from 'pg';
import type { EstadoVuelo, Vuelo } from '../../../shared/contratos.ts';
import type { EventoVuelo } from '../actualizaciones/canal.ts';
import { ErrorPublico } from '../http/errores.ts';
import { fechaSalidaSql, salidaElegibleSql } from './elegibilidad.ts';

type Filtros = { origen: string; destino: string; fecha: string };
export type FilaVuelo = Omit<Vuelo, 'salida' | 'llegada' | 'tarifa'> & {
  salida: Date; llegada: Date; monto_tarifa: string; moneda: string;
};

export const datosVueloSql = `
  SELECT v.vuelo_id AS id, v.origen, v.destino, ${fechaSalidaSql}::text AS fecha,
    v.salida, v.llegada, a.zona_horaria AS "zonaHorariaOrigen", v.monto_tarifa, v.moneda, v.estado
  FROM vuelos v JOIN aeropuertos a ON a.codigo=v.origen
`;

export function vueloPublico({ salida, llegada, monto_tarifa, moneda, ...vuelo }: FilaVuelo): Vuelo {
  const iso = (fecha: Date) => fecha.toISOString().replace(/\.000Z$/, 'Z');
  return { ...vuelo, salida: iso(salida), llegada: iso(llegada), tarifa: { monto: Number(monto_tarifa), moneda } };
}

export function validarFiltros({ origen, destino, fecha }: Record<string, unknown>): Filtros {
  const aeropuerto = (valor: unknown, campo: string) => {
    if (typeof valor !== 'string' || !/^[A-Z]{3}$/.test(valor)) {
      throw new ErrorPublico('ENTRADA_INVALIDA', { campos: [campo] });
    }
    return valor;
  };
  const origenValido = aeropuerto(origen, 'origen');
  const destinoValido = aeropuerto(destino, 'destino');
  if (typeof fecha !== 'string' || !/^(?!0000)\d{4}-\d\d-\d\d$/.test(fecha)) {
    throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['fecha'] });
  }
  const instante = new Date(fecha + 'T00:00:00Z');
  if (Number.isNaN(instante.getTime()) || instante.toISOString().slice(0, 10) !== fecha) {
    throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['fecha'] });
  }
  return { origen: origenValido, destino: destinoValido, fecha };
}

export async function buscarVuelos(pool: Pool, { origen, destino, fecha }: Filtros, instante: number) {
  const ahora = new Date(instante);
  const { rows } = await pool.query<{ hoy: string }>(`
    SELECT ($2::timestamptz AT TIME ZONE zona_horaria)::date::text AS hoy
    FROM aeropuertos WHERE codigo=$1
  `, [origen, ahora]);
  if (!rows[0]) throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['origen'] });
  if (fecha < rows[0].hoy) throw new ErrorPublico('FECHA_PASADA', { campos: ['fecha'] });
  const vuelos = await pool.query<FilaVuelo>(`
    ${datosVueloSql}
    WHERE ${salidaElegibleSql} AND v.origen=$2 AND v.destino=$3 AND ${fechaSalidaSql}=$4::date
    ORDER BY v.salida, v.vuelo_id
  `, [ahora, origen, destino, fecha]);
  return vuelos.rows.map(vueloPublico);
}

export function servicioEstadoVuelo(pool: Pool, publicar: (vuelo: EventoVuelo) => void) {
  return async (vueloId: string, estado: EstadoVuelo) => {
    const resultado = await pool.query(`
      UPDATE vuelos SET estado=$2 WHERE vuelo_id=$1 AND estado<>$2
    `, [vueloId, estado]);
    if (resultado.rowCount) publicar({ vueloId, estado });
  };
}
