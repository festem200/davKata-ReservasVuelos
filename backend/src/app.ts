import { randomUUID } from 'node:crypto';
import express from 'express';
import type { Pool } from 'pg';
import { ErrorPublico, responderError } from './http/errores.ts';
import { crearSesion } from './http/sesion.ts';
import { relojDelSistema } from './infra/reloj.ts';
import type { Reloj } from './infra/reloj.ts';

import { crearCanal } from './actualizaciones/canal.ts';
import { montarActualizaciones } from './actualizaciones/rutas.ts';
import { registrarActividad } from './reservas/actividad.ts';
import { crearExpiraciones } from './reservas/expiraciones.ts';
import { servicioDePago } from './reservas/pago.ts';
import { servicioDeBloqueos } from './reservas/servicio.ts';
import type { AvisoInicioPago } from './reservas/servicio.ts';
import { montarReservas } from './reservas/rutas.ts';
import { servicioItinerario } from './reservas/itinerario.ts';
import { servicioEstadoVuelo } from './vuelos/busqueda.ts';
import { montarVuelos } from './vuelos/rutas.ts';

type Opciones = {
  pool: Pool;
  vencimientosAutomaticos?: boolean;
  inactividadMaximaMs?: number | null;
  alRegistrarInicioDePago?: (aviso: AvisoInicioPago) => void | Promise<void>;
  secreto: string;
  ahora?: Reloj;
  frontend?: string;
  detrasDeProxy?: boolean;
};

export function crearAplicacion({ pool, secreto, ahora = relojDelSistema, frontend, detrasDeProxy = false,
  inactividadMaximaMs = 180_000, alRegistrarInicioDePago, vencimientosAutomaticos = true }: Opciones) {
  const app = express();
  const sesion = crearSesion(secreto);
  const api = express.Router();
  app.disable('x-powered-by');
  if (detrasDeProxy) app.set('trust proxy', 1);
  app.use((_req, res, next) => {
    res.locals.solicitudId = randomUUID();
    res.set('X-Request-Id', res.locals.solicitudId);
    next();
  });
  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  }, api);
  const canal = crearCanal();
  const expiraciones = crearExpiraciones(pool, ahora, canal.publicarAsiento, vencimientosAutomaticos);
  const iniciarPago = servicioDeBloqueos({
    pool, ahora, inactividadMaximaMs, alRegistrarInicioDePago,
    publicar: canal.publicarAsiento, actualizarPlazos: expiraciones.reprogramar,
  });
  montarActualizaciones(api, canal);
  montarVuelos(api, pool, ahora);
  const pago = servicioDePago(pool, ahora, canal.publicarAsiento, expiraciones.reprogramar);
  montarReservas(api, sesion, iniciarPago, registrarActividad(pool, ahora, expiraciones.reprogramar), pago,
    servicioItinerario(pool, ahora));
  api.use(() => { throw new ErrorPublico('RECURSO_NO_ENCONTRADO'); });
  if (frontend) {
    app.use('/assets', express.static(frontend + '/assets', { immutable: true, maxAge: '1y', fallthrough: false }));
    app.get(['/', '/ocupacion', '/vuelos/:vueloId', '/vuelos/:vueloId/ocupacion', '/pago/:bloqueoId'], sesion.establecer, (_req, res) => {
      res.sendFile('index.html', { root: frontend });
    });
  }
  app.use(() => { throw new ErrorPublico('RECURSO_NO_ENCONTRADO'); });
  app.use(responderError);
  return {
    app, sesion,
    iniciar: expiraciones.iniciar,
    cambiarEstadoVuelo: servicioEstadoVuelo(pool, canal.publicarVuelo),
    procesarVencimientos: expiraciones.procesar,
    async cerrar() {
      canal.cerrar();
      await expiraciones.cerrar();
    },
  };
}
