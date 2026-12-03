import type { Router } from 'express';
import { identificador } from '../http/errores.ts';
import type { crearCanal } from './canal.ts';

export function montarActualizaciones(api: Router, canal: ReturnType<typeof crearCanal>) {
  api.get('/vuelos/eventos', (_req, res) => canal.suscribir(res));
  api.get('/vuelos/:vueloId/eventos', (req, res) => {
    canal.suscribir(res, identificador(req.params.vueloId, 'vueloId'));
  });
}
