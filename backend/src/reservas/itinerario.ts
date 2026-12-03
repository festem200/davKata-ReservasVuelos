import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { Asignacion, Borrador, PasajeroDemo, SeleccionViaje } from '../../../shared/contratos.ts';
import { ErrorPublico, identificador } from '../http/errores.ts';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { capacidadDisponibleSql, datosVueloSql, vueloPublico } from '../vuelos/busqueda.ts';
import type { FilaVuelo } from '../vuelos/busqueda.ts';

type Itinerario = SeleccionViaje & { id: string; estado: Borrador['estado']; actualizadoEn: Date; reanudadoEnId: string | null };
const datos = `id, tipo, ida_id AS "idaId", regreso_id AS "regresoId",
  cantidad_pasajeros AS "cantidadPasajeros", estado, actualizado_en AS "actualizadoEn", reanudado_en_id AS "reanudadoEnId"`;
export const plazoBorradorMs = 24 * 60 * 60 * 1000;
const buscable = new Set(['programado', 'retrasado']);

function invalido(campo: string): never {
  throw new ErrorPublico('ENTRADA_INVALIDA', { campos: [campo] });
}

export function validarSeleccion(body: Record<string, unknown> | undefined): SeleccionViaje {
  const { tipo, idaId, regresoId, cantidadPasajeros } = body ?? {};
  if (tipo !== 'solo-ida' && tipo !== 'ida-regreso') invalido('tipo');
  if (typeof cantidadPasajeros !== 'number' || !Number.isInteger(cantidadPasajeros) ||
       cantidadPasajeros < 1 || cantidadPasajeros > 100) invalido('cantidadPasajeros');
  if (tipo === 'solo-ida' && regresoId != null) invalido('regresoId');
  return {
    tipo, cantidadPasajeros, idaId: identificador(idaId, 'idaId'),
    regresoId: tipo === 'ida-regreso' ? identificador(regresoId, 'regresoId') : null,
  };
}

const formatosPasajero = {
  nombre: /^.{1,100}$/u,
  apellidos: /^.{1,100}$/u,
  documentoDemo: /^[0-9]{1,30}$/,
  correoDemo: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  telefonoDemo: /^\+?\d{5,20}$/,
};

function validarPasajeros(valor: unknown, cantidad: number) {
  if (!Array.isArray(valor) || valor.length !== cantidad) invalido('pasajeros');
  const campos: string[] = [];
  const pasajeros = valor.map((entrada, indice): PasajeroDemo => {
    const obtener = (campo: keyof typeof formatosPasajero) => {
      const original = entrada?.[campo];
      const texto = typeof original === 'string' ? original.trim() : '';
      if (texto.length > 254 || !formatosPasajero[campo].test(texto)) campos.push(`pasajeros.${indice + 1}.${campo}`);
      return texto;
    };
    return { orden: indice + 1, nombre: obtener('nombre'), apellidos: obtener('apellidos'),
      documentoDemo: obtener('documentoDemo'), correoDemo: obtener('correoDemo'), telefonoDemo: obtener('telefonoDemo') };
  });
  if (campos.length) throw new ErrorPublico('ENTRADA_INVALIDA', { campos });
  const documentos = new Set<string>();
  for (const { orden, documentoDemo } of pasajeros) {
    if (documentos.has(documentoDemo)) campos.push(`pasajeros.${orden}.documentoDemo`);
    documentos.add(documentoDemo);
  }
  if (campos.length) throw new ErrorPublico('DOCUMENTO_DUPLICADO', { campos });
  return pasajeros;
}

export async function leerItinerario(cliente: Pool | PoolClient, id: string, sesion: string, instante: number, bloquear = false) {
  const { rows: [viaje] } = await cliente.query<Itinerario>(`
    SELECT ${datos} FROM itinerarios WHERE id=$1 AND sesion_titular_id=$2 ${bloquear ? 'FOR UPDATE' : ''}
  `, [id, sesion]);
  if (!viaje || ((viaje.estado === 'borrador' || viaje.estado === 'vencido') &&
      viaje.actualizadoEn.getTime() + plazoBorradorMs <= instante)) {
    throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
  }
  return viaje;
}

export async function publicarItinerario(cliente: Pool | PoolClient, viaje: Itinerario): Promise<Borrador> {
  const { rows: vuelos } = await cliente.query<FilaVuelo>(`
    ${datosVueloSql} WHERE v.vuelo_id = ANY($1::text[])
    ORDER BY array_position($1::text[], v.vuelo_id)
  `, [[viaje.idaId, viaje.regresoId].filter(Boolean)]);
  const { rows: pasajeros } = await cliente.query<PasajeroDemo>(`
    SELECT orden, nombre, apellidos, documento_demo AS "documentoDemo",
      correo_demo AS "correoDemo", telefono_demo AS "telefonoDemo"
    FROM pasajeros WHERE itinerario_id=$1 ORDER BY orden
  `, [viaje.id]);
  const { actualizadoEn: _privado, reanudadoEnId: _reanudacion, ...publico } = viaje;
  return { ...publico, tramos: vuelos.map(vueloPublico), pasajeros };
}

async function validarTramos(cliente: PoolClient, viaje: SeleccionViaje, instante: number) {
  const { rows } = await cliente.query<{
    vuelo_id: string; salida: Date; llegada: Date; estado: string;
    origen: string; destino: string; capacidad: number;
  }>(`
    SELECT v.vuelo_id, v.salida, v.llegada, v.origen, v.destino, v.estado,
      (${capacidadDisponibleSql('$2')})::int AS capacidad
    FROM vuelos v WHERE v.vuelo_id = ANY($1::text[])
      AND EXISTS (SELECT 1 FROM rutas_nacionales r WHERE r.origen=v.origen AND r.destino=v.destino)
  `, [[viaje.idaId, viaje.regresoId].filter(Boolean), new Date(instante)]);
  const ida = rows.find(({ vuelo_id }) => vuelo_id === viaje.idaId);
  const regreso = rows.find(({ vuelo_id }) => vuelo_id === viaje.regresoId);
  if (!ida || ida.salida.getTime() < instante || !buscable.has(ida.estado)) invalido('idaId');
  if (viaje.regresoId && (!regreso || regreso.origen !== ida.destino || regreso.destino !== ida.origen ||
      regreso.salida <= ida.llegada || !buscable.has(regreso.estado))) invalido('regresoId');
  if (rows.some(({ capacidad }) => viaje.cantidadPasajeros > capacidad)) invalido('cantidadPasajeros');
}

async function crearBorrador(cliente: PoolClient, sesion: string, seleccion: SeleccionViaje, instante: number) {
  const { rows: [viaje] } = await cliente.query<Itinerario>(`
    INSERT INTO itinerarios (id, sesion_titular_id, tipo, ida_id, regreso_id, cantidad_pasajeros, actualizado_en)
    VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING ${datos}
  `, [randomUUID(), sesion, seleccion.tipo, seleccion.idaId, seleccion.regresoId,
    seleccion.cantidadPasajeros, new Date(instante)]);
  return viaje;
}

export function servicioItinerario(pool: Pool, ahora: Reloj, liberarGrupo: (id: string) => Promise<void>) {
  return {
    async crear(sesion: string, seleccion: SeleccionViaje) {
      return enTransaccion(pool, async (cliente) => {
        const instante = ahora();
        await validarTramos(cliente, seleccion, instante);
        const viaje = await crearBorrador(cliente, sesion, seleccion, instante);
        return publicarItinerario(cliente, viaje);
      });
    },
    async leer(id: string, sesion: string) {
      return enTransaccion(pool, async (cliente) => publicarItinerario(
        cliente, await leerItinerario(cliente, id, sesion, ahora(), true),
      ));
    },
    async reanudar(id: string, sesion: string) {
      const previo = await leerItinerario(pool, id, sesion, ahora());
      if (previo.estado === 'bloqueado') {
        const { rows: [grupo] } = await pool.query<{ id: string }>(
          "SELECT id FROM conjuntos_bloqueo WHERE itinerario_id=$1 AND estado='activo'", [id]);
        if (grupo) await liberarGrupo(grupo.id);
      }
      return enTransaccion(pool, async (cliente) => {
        const viaje = await leerItinerario(cliente, id, sesion, ahora(), true);
        if (viaje.estado !== 'vencido') throw new ErrorPublico('BLOQUEO_NO_VIGENTE');
        const instante = ahora();
        if (viaje.reanudadoEnId) {
          return publicarItinerario(cliente, await leerItinerario(cliente, viaje.reanudadoEnId, sesion, instante, true));
        }
        await validarTramos(cliente, viaje, instante).catch((error: unknown) => {
          if (error instanceof ErrorPublico && error.codigo === 'ENTRADA_INVALIDA') throw new ErrorPublico('VUELO_NO_ELEGIBLE');
          throw error;
        });
        const borrador = await crearBorrador(cliente, sesion, viaje, instante);
        await cliente.query(`
          INSERT INTO pasajeros (itinerario_id,orden,nombre,apellidos,documento_demo,correo_demo,telefono_demo)
          SELECT $2,orden,nombre,apellidos,documento_demo,correo_demo,telefono_demo
          FROM pasajeros WHERE itinerario_id=$1
        `, [id, borrador.id]);
        await cliente.query('DELETE FROM pasajeros WHERE itinerario_id=$1', [id]);
        await cliente.query('UPDATE itinerarios SET reanudado_en_id=$2 WHERE id=$1', [id, borrador.id]);
        return publicarItinerario(cliente, borrador);
      });
    },
    async actualizar(id: string, sesion: string, cambios: Record<string, unknown> | undefined, asignaciones: Asignacion[]) {
      return enTransaccion(pool, async (cliente) => {
        const actual = await leerItinerario(cliente, id, sesion, ahora(), true);
        if (actual.estado !== 'borrador') return publicarItinerario(cliente, actual);
        const seleccion = validarSeleccion({
          ...actual, ...cambios,
          regresoId: cambios?.tipo === 'solo-ida' && cambios.regresoId === undefined ? null
            : cambios?.regresoId === undefined ? actual.regresoId : cambios.regresoId,
        });
        const instante = ahora();
        await validarTramos(cliente, seleccion, instante);
        const { rows: [viaje] } = await cliente.query<Itinerario>(`
          UPDATE itinerarios SET tipo=$2, ida_id=$3, regreso_id=$4, cantidad_pasajeros=$5,
            actualizado_en=$6 WHERE id=$1 RETURNING ${datos}
        `, [id, seleccion.tipo, seleccion.idaId, seleccion.regresoId, seleccion.cantidadPasajeros, new Date(instante)]);
        await cliente.query('DELETE FROM pasajeros WHERE itinerario_id=$1 AND orden>$2', [id, seleccion.cantidadPasajeros]);
        const borrador = await publicarItinerario(cliente, viaje);
        const ids = new Set([viaje.idaId, viaje.regresoId]);
        return { ...borrador, asignacionesInvalidadas: asignaciones.filter((plaza) =>
          !ids.has(plaza.vueloId) || plaza.pasajeroOrden > viaje.cantidadPasajeros) };
      });
    },
    async guardarPasajeros(id: string, sesion: string, entrada: unknown) {
      return enTransaccion(pool, async (cliente) => {
        const viaje = await leerItinerario(cliente, id, sesion, ahora(), true);
        if (viaje.estado !== 'borrador') throw new ErrorPublico('BLOQUEO_NO_VIGENTE');
        const pasajeros = validarPasajeros(entrada, viaje.cantidadPasajeros);
        for (const p of pasajeros) {
          await cliente.query(`
            INSERT INTO pasajeros VALUES ($1,$2,$3,$4,$5,$6,$7)
            ON CONFLICT (itinerario_id, orden) DO UPDATE SET nombre=excluded.nombre, apellidos=excluded.apellidos,
              documento_demo=excluded.documento_demo, correo_demo=excluded.correo_demo, telefono_demo=excluded.telefono_demo
          `, [id, p.orden, p.nombre, p.apellidos, p.documentoDemo, p.correoDemo, p.telefonoDemo]);
        }
        await cliente.query('UPDATE itinerarios SET actualizado_en=$2 WHERE id=$1', [id, new Date(ahora())]);
        return publicarItinerario(cliente, viaje);
      });
    },
  };
}
