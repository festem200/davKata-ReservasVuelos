import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { Asiento, Bloqueo } from '../../../shared/contratos.ts';
import { ErrorPublico } from '../http/errores.ts';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { exigirVueloReservable, leerVueloParaReserva } from '../vuelos/elegibilidad.ts';
import { crearAdmision } from './cola.ts';

export const diezMinutos = 600_000;
export type AvisoInicioPago = { sesion: string; vueloId: string; asientoId: string };
export type PublicarAsiento = (asiento: Asiento) => void;
export type BloqueoPersistido = {
  bloqueo_id: string;
  vuelo_id: string;
  asiento_id: string;
  sesion_titular_id: string;
  vence_en: Date;
  vence_inactividad_en: Date | null;
  estado: 'activo' | 'liberado' | 'consumido';
  conjunto_id?: string | null;
};

export async function tomarAsiento(cliente: PoolClient, vueloId: string, asientoId: string) {
  const { rowCount } = await cliente.query(`
    SELECT 1 FROM asientos a
    WHERE a.vuelo_id = $1 AND a.asiento_id = $2 FOR UPDATE OF a
  `, [vueloId, asientoId]);
  if (!rowCount) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
}

export function plazos(bloqueo: Pick<BloqueoPersistido, 'vence_en' | 'vence_inactividad_en'>) {
  return {
    venceEn: bloqueo.vence_en.toISOString(),
    venceInactividadEn: bloqueo.vence_inactividad_en?.toISOString() ?? null,
  };
}

export function bloqueoPublico(bloqueo: BloqueoPersistido): Bloqueo {
  return {
    bloqueoId: bloqueo.bloqueo_id,
    vueloId: bloqueo.vuelo_id,
    asientoId: bloqueo.asiento_id,
    estado: 'bloqueado',
    ...plazos(bloqueo),
  };
}

export class ConjuntoVencido extends Error {
  readonly grupoId: string;
  constructor(grupoId: string) {
    super('Finalizar el conjunto vencido.');
    this.grupoId = grupoId;
  }
}

export async function concederPlaza(cliente: PoolClient, plaza: AvisoInicioPago, instante: number,
  inactividadMaximaMs: number | null, conjuntoId: string | null = null) {
  const { sesion, vueloId, asientoId } = plaza;
  const instanteDb = new Date(instante);
  const ocupados = await cliente.query('SELECT 1 FROM reservas WHERE vuelo_id=$1 AND asiento_id=$2', [vueloId, asientoId]);
  const conflicto = (estado: 'ocupado' | 'bloqueado') =>
    new ErrorPublico('ASIENTO_NO_DISPONIBLE', conjuntoId ? { vueloId, asientoId, estado } : { asientoId, estado });
  if (ocupados.rowCount) throw conflicto('ocupado');
  const { rows: [pendiente] } = await cliente.query<{ vigente: boolean; conjunto_id: string | null }>(`
    SELECT LEAST(vence_en, vence_inactividad_en) > $3 AS vigente, conjunto_id FROM bloqueos
    WHERE vuelo_id=$1 AND asiento_id=$2 AND estado='activo'
  `, [vueloId, asientoId, instanteDb]);
  if (pendiente?.vigente) throw conflicto('bloqueado');
  if (pendiente?.conjunto_id) throw new ConjuntoVencido(pendiente.conjunto_id);
  if (pendiente) {
    await cliente.query(`
      UPDATE bloqueos SET estado='liberado', finalizado_en=$3
      WHERE vuelo_id=$1 AND asiento_id=$2 AND estado='activo'
    `, [vueloId, asientoId, instanteDb]);
  }
  const { rows: [bloqueo] } = await cliente.query<BloqueoPersistido>(`
    INSERT INTO bloqueos (bloqueo_id, vuelo_id, asiento_id, sesion_titular_id,
      concedido_en, vence_en, ultima_edicion_en, vence_inactividad_en, estado, conjunto_id)
    VALUES ($1,$2,$3,$4,$5,$6,$5,$7,'activo',$8) RETURNING *
  `, [
    randomUUID(), vueloId, asientoId, sesion, instanteDb, new Date(instante + diezMinutos),
    inactividadMaximaMs === null ? null : new Date(instante + inactividadMaximaMs), conjuntoId,
  ]);
  return bloqueo;
}

export function servicioDeBloqueos({
  pool, ahora, inactividadMaximaMs, alRegistrarInicioDePago, admitir = crearAdmision(alRegistrarInicioDePago),
  liberarGrupo, publicar = () => {}, actualizarPlazos = () => {},
}: {
  pool: Pool;
  ahora: Reloj;
  inactividadMaximaMs: number | null;
  alRegistrarInicioDePago?: (aviso: AvisoInicioPago) => void | Promise<void>;
  admitir?: ReturnType<typeof crearAdmision>;
  liberarGrupo?: (id: string) => Promise<void>;
  publicar?: PublicarAsiento;
  actualizarPlazos?: () => void;
}) {
  return function iniciarPago(sesion: string, vueloId: string, asientoId: string) {
    const plaza = { sesion, vueloId, asientoId };
    return admitir(plaza, async () => {
      const conceder = () => enTransaccion(pool, async (cliente) => {
        await tomarAsiento(cliente, vueloId, asientoId);
        const vuelo = await leerVueloParaReserva(cliente, vueloId);
        const instante = ahora();
        exigirVueloReservable(vuelo, instante);
        return concederPlaza(cliente, plaza, instante, inactividadMaximaMs);
      });
      const bloqueo = await conceder().catch(async (error: unknown) => {
        if (!(error instanceof ConjuntoVencido) || !liberarGrupo) throw error;
        await liberarGrupo(error.grupoId);
        return conceder();
      });
      publicar({ vueloId, asientoId, estado: 'bloqueado' });
      actualizarPlazos();
      return bloqueoPublico(bloqueo);
    });
  };
}

export async function leerBloqueoTitular(cliente: Pool | PoolClient, bloqueoId: string, sesion: string) {
  const { rows } = await cliente.query<BloqueoPersistido>(
    'SELECT * FROM bloqueos WHERE bloqueo_id=$1 AND sesion_titular_id=$2 AND conjunto_id IS NULL', [bloqueoId, sesion],
  );
  if (!rows[0]) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
  return rows[0];
}
