import type { Pool } from 'pg';
import { ErrorPublico } from '../http/errores.ts';
import { enTransaccion } from '../infra/postgres.ts';
import type { Reloj } from '../infra/reloj.ts';
import { leerBloqueoTitular, plazos, tomarAsiento } from './servicio.ts';
import type { BloqueoPersistido } from './servicio.ts';
import { vencido } from './vencimiento.ts';

export function registrarActividad(pool: Pool, ahora: Reloj, actualizarPlazos: () => void) {
  return async function editar(bloqueoId: string, sesion: string) {
    const resultado = await enTransaccion(pool, async (cliente) => {
      const objetivo = await leerBloqueoTitular(cliente, bloqueoId, sesion);
      await tomarAsiento(cliente, objetivo.vuelo_id, objetivo.asiento_id);
      const actual = await leerBloqueoTitular(cliente, bloqueoId, sesion);
      const instante = ahora();
      if (actual.estado !== 'activo' || vencido(actual, instante)) throw new ErrorPublico('BLOQUEO_NO_VIGENTE', { vueloId: actual.vuelo_id });
      const { rows } = await cliente.query<BloqueoPersistido>(`
        UPDATE bloqueos
        SET ultima_edicion_en=GREATEST(ultima_edicion_en, $2),
            vence_inactividad_en=vence_inactividad_en + (GREATEST(ultima_edicion_en, $2) - ultima_edicion_en)
        WHERE bloqueo_id=$1 RETURNING *
      `, [bloqueoId, new Date(instante)]);
      return plazos(rows[0]);
    });
    actualizarPlazos();
    return resultado;
  };
}
