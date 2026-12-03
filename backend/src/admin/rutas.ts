import { json } from 'express';
import type { Router } from 'express';
import type { Pool } from 'pg';
import type { crearCanal } from '../actualizaciones/canal.ts';
import { identificador } from '../http/errores.ts';
import type { Reloj } from '../infra/reloj.ts';
import { leerOcupacion, leerPanel, listarConsultables } from '../vuelos/ocupacion.ts';
import type { crearSesionAdmin } from './sesion.ts';

export function montarAdmin(api: Router, pool: Pool, ahora: Reloj, sesion: ReturnType<typeof crearSesionAdmin>,
  canal: ReturnType<typeof crearCanal>) {
  api.post('/admin/sesion', json({ limit: '2kb' }), sesion.ingresar);
  api.get('/admin/sesion', sesion.exigir, (_req, res) => { res.json(res.locals.admin); });
  api.delete('/admin/sesion', sesion.salir);
  api.get(['/admin/vuelos', '/vuelos/consultables'], sesion.exigir, async (_req, res) => {
    res.json(await listarConsultables(pool, ahora()));
  });
  api.get('/admin/vuelos/:vueloId/ocupacion', sesion.exigir, async (req, res) => {
    res.json(await leerPanel(pool, identificador(req.params.vueloId, 'vueloId'), ahora()));
  });
  api.get('/vuelos/:vueloId/ocupacion', sesion.exigir, async (req, res) => {
    res.json(await leerOcupacion(pool, identificador(req.params.vueloId, 'vueloId'), ahora()));
  });
  api.get('/admin/vuelos/:vueloId/eventos', sesion.exigir, async (req, res) => {
    const vueloId = identificador(req.params.vueloId, 'vueloId');
    await leerPanel(pool, vueloId, ahora());
    const flujo = sesion.vincularFlujo(req, () => { res.end(); });
    res.on('close', flujo.limpiar);
    canal.suscribir(res, vueloId, flujo.vigente);
  });
}
