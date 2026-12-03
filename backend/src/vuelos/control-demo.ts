import { createInterface } from 'node:readline';
import type { Readable, Writable } from 'node:stream';
import type { EstadoVuelo } from '../../../shared/contratos.ts';

export function controlarEstadosDemo(entrada: Readable, salida: Writable,
  cambiarEstado: (vuelo: string, estado: EstadoVuelo) => Promise<boolean>) {
  const lineas = createInterface({ input: entrada, terminal: false });
  const terminado = (async () => {
    for await (const linea of lineas) {
      const comando = /^estado\s+([A-Za-z0-9_-]+)\s+(programado|retrasado|cancelado|agotado)$/.exec(linea.trim());
      if (!comando) {
        salida.write('Usa: estado <vuelo> <programado|retrasado|cancelado|agotado>\n');
        continue;
      }
      try {
        const cambio = await cambiarEstado(comando[1], comando[2] as EstadoVuelo);
        salida.write(cambio ? 'Estado actualizado.\n' : 'El vuelo no existe o ya tiene ese estado.\n');
      } catch {
        salida.write('No se pudo cambiar el estado del vuelo.\n');
      }
    }
  })();
  return { cerrar: () => lineas.close(), terminado };
}
