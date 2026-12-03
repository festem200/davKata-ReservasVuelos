import { json } from 'express';
import type { RequestHandler, Router } from 'express';
import { ErrorPublico, idDeBloqueo, identificador } from '../http/errores.ts';
import type { registrarActividad } from './actividad.ts';
import type { crearSesion } from '../http/sesion.ts';
import type { servicioDePago, servicioPagoViaje } from './pago.ts';
import type { servicioDeBloqueos } from './servicio.ts';
import { validarSeleccion } from './itinerario.ts';
import type { servicioItinerario } from './itinerario.ts';
import { validarAsignaciones } from './conjuntos.ts';
import type { servicioConjuntos } from './conjuntos.ts';

const exigirSinCuerpo: RequestHandler = (req, _res, next) => {
  if (Number(req.get('content-length') ?? '0') > 0 || req.get('transfer-encoding') !== undefined) {
    throw new ErrorPublico('ENTRADA_INVALIDA');
  }
  next();
};

export function montarReservas(
  api: Router,
  sesion: ReturnType<typeof crearSesion>,
  iniciarPago: ReturnType<typeof servicioDeBloqueos>,
  editar: ReturnType<typeof registrarActividad>,
  pago: ReturnType<typeof servicioDePago>,
  itinerarios: ReturnType<typeof servicioItinerario>,
  conjuntos: ReturnType<typeof servicioConjuntos>,
  pagoViaje: ReturnType<typeof servicioPagoViaje>,
) {
  const { exigirEscritura } = sesion;
  const datosViaje = json({ limit: '64kb' });
  api.post('/itinerarios', exigirEscritura, datosViaje, async (req, res) => {
    res.status(201).json(await itinerarios.crear(res.locals.sesion, validarSeleccion(req.body)));
  });
  api.get('/itinerarios/:id', async (req, res) => {
    const titular = sesion.leer(req);
    if (!titular) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
    res.json(await itinerarios.leer(idDeBloqueo(req.params.id), titular));
  });
  api.patch('/itinerarios/:id', exigirEscritura, datosViaje, async (req, res) => {
    const id = idDeBloqueo(req.params.id);
    const titular = res.locals.sesion;
    const entrada = req.body?.asignaciones;
    const provisionales = entrada === undefined || (Array.isArray(entrada) && !entrada.length) ? [] : validarAsignaciones(entrada);
    const borrador = await itinerarios.actualizar(id, titular, req.body, provisionales);
    res.json(borrador.estado === 'bloqueado' ? { ...borrador, pago: await conjuntos.continuar(id, titular) } : borrador);
  });
  api.put('/itinerarios/:id/pasajeros', exigirEscritura, datosViaje, async (req, res) => {
    res.json(await itinerarios.guardarPasajeros(idDeBloqueo(req.params.id), res.locals.sesion, req.body?.pasajeros));
  });
  api.post('/itinerarios/:id/reanudar', exigirEscritura, exigirSinCuerpo, async (req, res) => {
    res.json(await itinerarios.reanudar(idDeBloqueo(req.params.id), res.locals.sesion));
  });
  api.post('/itinerarios/:id/bloqueos', exigirEscritura, datosViaje, async (req, res) => {
    res.status(201).json(await conjuntos.iniciar(idDeBloqueo(req.params.id), res.locals.sesion, validarAsignaciones(req.body?.asignaciones)));
  });
  api.get('/itinerarios/:id/pago', async (req, res) => {
    const titular = sesion.leer(req);
    if (!titular) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
    res.json(await conjuntos.continuar(idDeBloqueo(req.params.id), titular));
  });
  api.post('/itinerarios/:id/pago/actividad', exigirEscritura, exigirSinCuerpo, async (req, res) => {
    res.json(await conjuntos.editar(idDeBloqueo(req.params.id), res.locals.sesion));
  });
  api.get('/itinerarios/:id/pago/confirmacion', async (req, res) => {
    const titular = sesion.leer(req);
    if (!titular) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
    res.json(await pagoViaje.leer(idDeBloqueo(req.params.id), titular));
  });
  api.post('/itinerarios/:id/pago/confirmacion', exigirEscritura, json({ limit: '1kb' }), async (req, res) => {
    if (req.body?.pagoFicticio !== true || Object.keys(req.body).length !== 1) {
      throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['pagoFicticio'] });
    }
    const resultado = await pagoViaje.confirmar(idDeBloqueo(req.params.id), res.locals.sesion);
    res.status(resultado.nueva ? 201 : 200).json(resultado.cuerpo);
  });
  api.get('/bloqueos/:bloqueoId', async (req, res) => {
    const titular = sesion.leer(req);
    if (!titular) throw new ErrorPublico('RECURSO_NO_ENCONTRADO');
    res.json(await pago.continuar(idDeBloqueo(req.params.bloqueoId), titular));
  });
  api.post('/bloqueos/:bloqueoId/confirmacion', exigirEscritura, json({ limit: '1kb' }), async (req, res) => {
    if (req.body?.pagoFicticio !== true || Object.keys(req.body).length !== 1) {
      throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['pagoFicticio'] });
    }
    res.status(201).json(await pago.confirmar(idDeBloqueo(req.params.bloqueoId), res.locals.sesion));
  });
  api.post('/bloqueos/:bloqueoId/actividad', exigirEscritura, exigirSinCuerpo, async (req, res) => {
    res.json(await editar(idDeBloqueo(req.params.bloqueoId), res.locals.sesion));
  });
  api.post('/vuelos/:vueloId/asientos/:asientoId/bloqueos', exigirEscritura, exigirSinCuerpo, async (req, res) => {
    const vueloId = identificador(req.params.vueloId, 'vueloId');
    const asientoId = identificador(req.params.asientoId, 'asientoId');
    res.status(201).json(await iniciarPago(res.locals.sesion, vueloId, asientoId));
  });
}
