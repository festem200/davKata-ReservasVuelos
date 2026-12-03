import type { Response } from 'express';
import type { Asiento, EstadoVuelo } from '../../../shared/contratos.ts';

export type EventoVuelo = { vueloId: string; estado: EstadoVuelo };

export function crearCanal() {
  const conexiones = new Map<string, Map<Response, (() => Promise<boolean>) | undefined>>();
  const general = 'vuelos';
  return {
    suscribir(res: Response, vueloId?: string, vigente?: () => Promise<boolean>) {
      const alcance = vueloId === undefined ? general : 'vuelo:' + vueloId;
      const grupo = conexiones.get(alcance) ?? new Map<Response, (() => Promise<boolean>) | undefined>();
      grupo.set(res, vigente);
      conexiones.set(alcance, grupo);
      const latido = setInterval(() => res.write(': mantenimiento\n\n'), 15_000);
      latido.unref();
      res.on('close', () => {
        clearInterval(latido);
        grupo.delete(res);
        if (!grupo.size) conexiones.delete(alcance);
      });
      res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders();
      res.write(': conectado\n\n');
    },
    publicarAsiento(asiento: Asiento) {
      publicar('vuelo:' + asiento.vueloId, 'asiento.actualizado', asiento);
      publicar(general, 'capacidad.actualizada', { vueloId: asiento.vueloId });
    },
    publicarVuelo(vuelo: EventoVuelo) {
      publicar(general, 'vuelo.actualizado', vuelo);
    },
    cerrar() {
      for (const grupo of conexiones.values()) {
        for (const res of grupo.keys()) res.end();
      }
    },
  };

  function publicar(alcance: string, evento: string, datos: Asiento | EventoVuelo | { vueloId: string }) {
    const mensaje = 'event: ' + evento + '\ndata: ' + JSON.stringify(datos) + '\n\n';
    for (const [res, vigente] of conexiones.get(alcance) ?? []) {
      const emitir = (permitido: boolean) => {
        if (!res.writableEnded && (!permitido || !res.write(mensaje))) res.end();
      };
      if (vigente) void vigente().then(emitir, () => emitir(false));
      else emitir(true);
    }
  }
}
