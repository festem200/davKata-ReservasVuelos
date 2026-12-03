import { randomUUID } from 'node:crypto';
import express from 'express';
import { ErrorPublico, responderError } from './http/errores.ts';
import { crearSesion } from './http/sesion.ts';
import { relojDelSistema } from './infra/reloj.ts';
import type { Reloj } from './infra/reloj.ts';

type Opciones = {
  secreto: string;
  ahora?: Reloj;
  frontend?: string;
  detrasDeProxy?: boolean;
};

export function crearAplicacion({ secreto, ahora = relojDelSistema, frontend, detrasDeProxy = false }: Opciones) {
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
  api.use(() => { throw new ErrorPublico('RECURSO_NO_ENCONTRADO'); });
  if (frontend) {
    app.use('/assets', express.static(frontend + '/assets', { immutable: true, maxAge: '1y', fallthrough: false }));
    app.get('/{*ruta}', sesion.establecer, (_req, res) => {
      res.sendFile('index.html', { root: frontend });
    });
  }
  app.use(() => { throw new ErrorPublico('RECURSO_NO_ENCONTRADO'); });
  app.use(responderError);
  return { app, ahora, sesion };
}
