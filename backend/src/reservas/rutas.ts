import type { RequestHandler, Router } from 'express';
import { ErrorPublico, idDeBloqueo, identificador } from '../http/errores.ts';
import type { registrarActividad } from './actividad.ts';
import type { servicioDeBloqueos } from './servicio.ts';

const exigirSinCuerpo: RequestHandler = (req, _res, next) => {
  if (Number(req.get('content-length') ?? '0') > 0 || req.get('transfer-encoding') !== undefined) {
    throw new ErrorPublico('ENTRADA_INVALIDA');
  }
  next();
};

export function montarReservas(
  api: Router,
  exigirEscritura: RequestHandler,
  iniciarPago: ReturnType<typeof servicioDeBloqueos>,
  editar: ReturnType<typeof registrarActividad>,
) {
  api.post('/bloqueos/:bloqueoId/actividad', exigirEscritura, exigirSinCuerpo, async (req, res) => {
    res.json(await editar(idDeBloqueo(req.params.bloqueoId), res.locals.sesion));
  });
  api.post('/vuelos/:vueloId/asientos/:asientoId/bloqueos', exigirEscritura, exigirSinCuerpo, async (req, res) => {
    const vueloId = identificador(req.params.vueloId, 'vueloId');
    const asientoId = identificador(req.params.asientoId, 'asientoId');
    res.status(201).json(await iniciarPago(res.locals.sesion, vueloId, asientoId));
  });
}
