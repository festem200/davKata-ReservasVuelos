import { randomUUID } from 'node:crypto';
import express from 'express';
import type { Pool } from 'pg';
import { ErrorPublico, responderError } from './http/errores.ts';
import { crearSesion } from './http/sesion.ts';
import { relojDelSistema } from './infra/reloj.ts';
import type { Reloj } from './infra/reloj.ts';

import { crearCanal } from './actualizaciones/canal.ts';
import { montarActualizaciones } from './actualizaciones/rutas.ts';
import { crearSesionAdmin, vigenciaAdminPredeterminadaMs } from './admin/sesion.ts';
import { montarAdmin } from './admin/rutas.ts';
import { registrarActividad } from './reservas/actividad.ts';
import { crearExpiraciones } from './reservas/expiraciones.ts';
import { servicioDePago, servicioPagoViaje } from './reservas/pago.ts';
import { servicioDeBloqueos } from './reservas/servicio.ts';
import type { AvisoInicioPago } from './reservas/servicio.ts';
import { montarReservas } from './reservas/rutas.ts';
import { servicioItinerario } from './reservas/itinerario.ts';
import { crearAdmision } from './reservas/cola.ts';
import { servicioConjuntos } from './reservas/conjuntos.ts';
import { servicioExpiracionConjunto } from './reservas/expiracion-conjunto.ts';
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
  vigenciaAdminMs?: number;
};

export function crearAplicacion({ pool, secreto, ahora = relojDelSistema, frontend, detrasDeProxy = false,
  inactividadMaximaMs = 180_000, alRegistrarInicioDePago, vencimientosAutomaticos = true,
  vigenciaAdminMs = vigenciaAdminPredeterminadaMs }: Opciones) {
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
  const administracion = crearSesionAdmin(pool, ahora, vigenciaAdminMs);
  const admitir = crearAdmision(alRegistrarInicioDePago);
  const grupos = servicioExpiracionConjunto(pool, ahora, canal.publicarAsiento);
  const expiraciones = crearExpiraciones(pool, ahora, canal.publicarAsiento, vencimientosAutomaticos, grupos.procesar);
  const iniciarPago = servicioDeBloqueos({
    pool, ahora, inactividadMaximaMs, admitir, liberarGrupo: grupos.liberar,
    publicar: canal.publicarAsiento, actualizarPlazos: expiraciones.reprogramar,
  });
  montarActualizaciones(api, canal);
  montarVuelos(api, pool, ahora);
  montarAdmin(api, pool, ahora, administracion, canal);
  const pago = servicioDePago(pool, ahora, canal.publicarAsiento, expiraciones.reprogramar);
  montarReservas(api, sesion, iniciarPago, registrarActividad(pool, ahora, expiraciones.reprogramar), pago,
    servicioItinerario(pool, ahora, grupos.liberar), servicioConjuntos({
      pool, ahora, admitir, inactividadMaximaMs, liberarGrupo: grupos.liberar,
      publicar: canal.publicarAsiento, actualizarPlazos: expiraciones.reprogramar,
    }), servicioPagoViaje(pool, ahora, canal.publicarAsiento, expiraciones.reprogramar));
  api.use(() => { throw new ErrorPublico('RECURSO_NO_ENCONTRADO'); });
  if (frontend) {
    app.get('/favicon.svg', (_req, res) => res.sendFile('favicon.svg', { root: frontend, maxAge: '1h' }));
    app.use('/assets', express.static(frontend + '/assets', { immutable: true, maxAge: '1y', fallthrough: false }));
    app.get(['/ocupacion', '/vuelos/:vueloId/ocupacion'], (req, res) => {
      const vueloId = req.params.vueloId;
      const destino = typeof vueloId === 'string' ? '/admin/vuelos/' + encodeURIComponent(vueloId) + '/ocupacion' : '/admin/ocupacion';
      res.redirect(destino);
    });
    app.get(['/admin/ocupacion', '/admin/vuelos/:vueloId/ocupacion'], async (req, res) => {
      res.set('Cache-Control', 'no-store');
      if (!(await administracion.leer(req))) {
        res.redirect('/admin/ingreso?destino=' + encodeURIComponent(req.path));
        return;
      }
      res.sendFile('index.html', { root: frontend });
    });
    app.get(['/admin/ingreso', '/', '/vuelos/:vueloId', '/pago/:bloqueoId', '/viaje/:id',
      '/viaje/:id/pago'], sesion.establecer, (_req, res) => {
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
