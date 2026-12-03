import type { Pool } from 'pg';
import type { EstadoVuelo, Vuelo } from '../../../shared/contratos.ts';
import type { EventoVuelo } from '../actualizaciones/canal.ts';
import { ErrorPublico } from '../http/errores.ts';
import { fechaSalidaSql, salidaElegibleSql } from './elegibilidad.ts';

type Filtros = { origen: string; destino: string; fecha: string; pasajeros: number | null };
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

export function validarFiltros({ origen, destino, fecha, pasajeros }: Record<string, unknown>): Filtros {
  const aeropuerto = (valor: unknown, campo: string) => {
    if (typeof valor !== 'string' || !/^[A-Z]{3}$/.test(valor)) {
      throw new ErrorPublico('ENTRADA_INVALIDA', { campos: [campo] });
    }
    return valor;
  };
  const origenValido = aeropuerto(origen, 'origen');
  const destinoValido = aeropuerto(destino, 'destino');
  if (origenValido === destinoValido) throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['destino'] });
  if (pasajeros !== undefined && (typeof pasajeros !== 'string' || !/^(?:[1-9][0-9]?|100)$/.test(pasajeros))) {
    throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['pasajeros'] });
  }
  if (typeof fecha !== 'string' || !/^(?!0000)\d{4}-\d\d-\d\d$/.test(fecha)) {
    throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['fecha'] });
  }
  const instante = new Date(fecha + 'T00:00:00Z');
  if (Number.isNaN(instante.getTime()) || instante.toISOString().slice(0, 10) !== fecha) {
    throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['fecha'] });
  }
  return { origen: origenValido, destino: destinoValido, fecha, pasajeros: pasajeros === undefined ? null : Number(pasajeros) };
}

export function capacidadDisponibleSql(reloj: string, vuelo = 'v.vuelo_id') {
  return `SELECT count(*) FROM asientos a2 WHERE a2.vuelo_id=${vuelo}
    AND NOT EXISTS (SELECT 1 FROM reservas r WHERE (r.vuelo_id,r.asiento_id)=(a2.vuelo_id,a2.asiento_id))
    AND NOT EXISTS (SELECT 1 FROM bloqueos b WHERE (b.vuelo_id,b.asiento_id)=(a2.vuelo_id,a2.asiento_id)
      AND b.estado='activo' AND LEAST(b.vence_en,b.vence_inactividad_en) > ${reloj})`;
}

export async function buscarVuelos(pool: Pool, { origen, destino, fecha, pasajeros }: Filtros, instante: number) {
  const ahora = new Date(instante);
  const { rows } = await pool.query<{ hoy: string }>(`
    SELECT ($2::timestamptz AT TIME ZONE zona_horaria)::date::text AS hoy
    FROM aeropuertos WHERE codigo=$1
  `, [origen, ahora]);
  if (!rows[0]) throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['origen'] });
  if (fecha < rows[0].hoy) throw new ErrorPublico('FECHA_PASADA', { campos: ['fecha'] });
  if (pasajeros !== null) {
    const ruta = await pool.query('SELECT 1 FROM rutas_nacionales WHERE origen=$1 AND destino=$2', [origen, destino]);
    if (!ruta.rowCount) throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['destino'] });
  }
  const vuelos = await pool.query<FilaVuelo>(`
    SELECT vuelo.*, round(extract(epoch FROM (vuelo.llegada-vuelo.salida))/60)::int AS "duracionMinutos",
      (vuelo.estado IN ('programado','retrasado') AND
        (${capacidadDisponibleSql('$1', 'vuelo.id')}) >= $5::int) AS elegible
    FROM (${datosVueloSql}
      WHERE ${salidaElegibleSql} AND v.origen=$2 AND v.destino=$3 AND ${fechaSalidaSql}=$4::date) AS vuelo
    ORDER BY vuelo.salida, vuelo.id
  `, [ahora, origen, destino, fecha, pasajeros ?? 1]);
  return vuelos.rows.map(vueloPublico);
}

export function servicioEstadoVuelo(pool: Pool, publicar: (vuelo: EventoVuelo) => void) {
  return async (vueloId: string, estado: EstadoVuelo) => {
    const resultado = await pool.query(`
      UPDATE vuelos SET estado=$2 WHERE vuelo_id=$1 AND estado<>$2
    `, [vueloId, estado]);
    if (resultado.rowCount) publicar({ vueloId, estado });
    return Boolean(resultado.rowCount);
  };
}
