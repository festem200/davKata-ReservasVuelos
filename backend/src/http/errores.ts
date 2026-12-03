import type { ErrorRequestHandler } from 'express';

const errores = {
  ENTRADA_INVALIDA: [400, 'Revisa los campos de la solicitud.'],
  DOCUMENTO_DUPLICADO: [400, 'Cada pasajero debe tener una cédula distinta.'],
  FECHA_PASADA: [400, 'Elige el día actual del aeropuerto de origen o una fecha posterior.'],
  ADMIN_REQUERIDO: [401, 'Ingresa con una cuenta administrativa válida.'],
  SESION_REQUERIDA: [403, 'Vuelve al mapa para establecer tu sesión.'],
  RECURSO_NO_ENCONTRADO: [404, 'No se pudo abrir el recurso solicitado.'],
  ASIENTO_NO_DISPONIBLE: [409, 'El asiento ya no está disponible. Elige otro.'],
  BLOQUEO_NO_VIGENTE: [409, 'El bloqueo terminó. Vuelve al mapa para elegir un asiento.'],
  VUELO_YA_SALIO: [409, 'Este vuelo ya salió. Elige otro vuelo.'],
  VUELO_NO_ELEGIBLE: [409, 'El vuelo cambió de estado. Elige otro.'],
  ERROR_INTERNO: [500, 'Ocurrió un error. Inténtalo de nuevo.'],
} as const;

type Codigo = keyof typeof errores;
type Campos = { campos?: string[]; vueloId?: string; asientoId?: string; estado?: 'bloqueado' | 'ocupado' };

export class ErrorPublico extends Error {
  readonly estado: number;
  readonly codigo: Codigo;
  readonly campos?: Campos;

  constructor(codigo: Codigo, campos?: Campos) {
    super(errores[codigo][1]);
    this.estado = errores[codigo][0];
    this.codigo = codigo;
    this.campos = campos;
  }
}

export const responderError: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) return next(error);
  let publico: ErrorPublico;
  if (error instanceof ErrorPublico) {
    publico = error;
  } else if (error?.status === 404) {
    publico = new ErrorPublico('RECURSO_NO_ENCONTRADO');
  } else if (error instanceof URIError || ['entity.parse.failed', 'entity.too.large', 'encoding.unsupported', 'charset.unsupported'].includes(error?.type)) {
    publico = new ErrorPublico('ENTRADA_INVALIDA');
  } else {
    console.error('Solicitud fallida', res.locals.solicitudId, error?.code ?? error?.name ?? 'Error');
    publico = new ErrorPublico('ERROR_INTERNO');
  }
  if (publico.estado === 401) res.set('WWW-Authenticate', 'Session realm="Administración de la kata"');
  res.status(publico.estado).json({
    codigo: publico.codigo,
    mensaje: publico.message,
    ...publico.campos,
  });
};

export function identificador(valor: unknown, campo: string) {
  if (typeof valor !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(valor)) {
    throw new ErrorPublico('ENTRADA_INVALIDA', { campos: [campo] });
  }
  return valor;
}

export function idDeBloqueo(valor: unknown) {
  if (typeof valor !== 'string' || !/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/.test(valor)) {
    throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['bloqueoId'] });
  }
  return valor;
}
