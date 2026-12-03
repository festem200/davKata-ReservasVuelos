import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Request, RequestHandler } from 'express';
import { ErrorPublico } from './errores.ts';

export const cookieSesion = 'kata_sesion';
const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/;

export function crearSesion(secreto: string) {
  function firma(id: string) {
    return createHmac('sha256', secreto).update(id).digest('base64url');
  }
  function leer(req: Request) {
    const prefijo = cookieSesion + '=';
    const cookie = req.headers.cookie?.split(';').map((valor) => valor.trim()).find((valor) => valor.startsWith(prefijo));
    if (!cookie) return null;
    const [id, recibida, extra] = cookie.slice(prefijo.length).split('.');
    if (!uuid.test(id) || !recibida || extra !== undefined || !/^[\w-]{43}$/.test(recibida)) return null;
    return timingSafeEqual(Buffer.from(firma(id)), Buffer.from(recibida)) ? id : null;
  }
  function firmar(id: string) {
    return id + '.' + firma(id);
  }
  const establecer: RequestHandler = (req, res, next) => {
    let id = leer(req);
    if (!id) {
      id = randomUUID();
      res.cookie(cookieSesion, firmar(id), { httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });
    }
    res.locals.sesion = id;
    res.set('Cache-Control', 'no-store');
    next();
  };
  const exigirEscritura: RequestHandler = (req, res, next) => {
    const id = leer(req);
    const origin = req.get('origin');
    if (!id || (origin !== undefined && origin !== req.protocol + '://' + req.get('host'))) {
      throw new ErrorPublico('SESION_REQUERIDA');
    }
    res.locals.sesion = id;
    next();
  };
  return { establecer, exigirEscritura, firmar, leer };
}
