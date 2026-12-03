import type { Pool } from 'pg';
import type { Reloj } from '../infra/reloj.ts';
import type { PublicarAsiento } from './servicio.ts';
import { liberarVencido } from './vencimiento.ts';

export function crearExpiraciones(pool: Pool, ahora: Reloj, publicar: PublicarAsiento, automatico: boolean,
  procesarConjuntos?: () => Promise<void>) {
  let temporizador: NodeJS.Timeout | undefined;
  let cola = Promise.resolve();
  let cerrado = false;

  async function procesar() {
    await procesarConjuntos?.();
    const { rows } = await pool.query<{ bloqueo_id: string }>(`
      SELECT bloqueo_id FROM bloqueos
      WHERE estado='activo' AND conjunto_id IS NULL AND LEAST(vence_en, vence_inactividad_en) <= $1
    `, [new Date(ahora())]);
    for (const { bloqueo_id } of rows) await liberarVencido(pool, ahora, bloqueo_id, publicar);
  }

  function programarEn(demora: number) {
    if (cerrado) return;
    temporizador = setTimeout(() => encolar(true), demora);
    temporizador.unref();
  }

  function encolar(liberar: boolean) {
    if (!automatico || cerrado) return;
    cola = cola.then(async () => {
      clearTimeout(temporizador);
      if (cerrado) return;
      if (liberar) await procesar();
      const { rows } = await pool.query<{ proximo: Date | null }>(`
        SELECT min(LEAST(vence_en, vence_inactividad_en)) AS proximo FROM bloqueos WHERE estado='activo'
      `);
      const { proximo } = rows[0];
      programarEn(proximo ? Math.max(0, Math.min(60_000, proximo.getTime() - ahora())) : 60_000);
    }).catch((error) => {
      console.error('Falló el procesamiento de vencimientos', error?.code ?? error?.name);
      programarEn(1_000);
    });
  }

  return {
    procesar,
    reprogramar: () => encolar(false),
    async iniciar() {
      await procesar();
      encolar(false);
    },
    async cerrar() {
      cerrado = true;
      clearTimeout(temporizador);
      await cola;
    },
  };
}
