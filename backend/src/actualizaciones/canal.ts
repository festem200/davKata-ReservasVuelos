import type { Response } from 'express';
import type { Asiento, EstadoVuelo } from '../../../shared/contratos.ts';

export type EventoVuelo = { vueloId: string; estado: EstadoVuelo };

export function crearCanal() {
  const conexiones = new Map<string, Set<Response>>();
  const general = 'vuelos';
  return {
    suscribir(res: Response, vueloId?: string) {
      const alcance = vueloId === undefined ? general : 'vuelo:' + vueloId;
      const grupo = conexiones.get(alcance) ?? new Set<Response>();
      grupo.add(res);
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
    },
    publicarVuelo(vuelo: EventoVuelo) {
      publicar(general, 'vuelo.actualizado', vuelo);
    },
    cerrar() {
      for (const grupo of conexiones.values()) {
        for (const res of grupo) res.end();
      }
    },
  };

  function publicar(alcance: string, evento: string, datos: Asiento | EventoVuelo) {
    const mensaje = 'event: ' + evento + '\ndata: ' + JSON.stringify(datos) + '\n\n';
    for (const res of conexiones.get(alcance) ?? []) {
      if (!res.writableEnded && !res.write(mensaje)) res.end();
    }
  }
}
