import type { Router } from 'express';
import type { Pool } from 'pg';
import { identificador } from '../http/errores.ts';
import type { Reloj } from '../infra/reloj.ts';
import { leerInventario } from './inventario.ts';
import { leerOcupacion } from './ocupacion.ts';

export function montarVuelos(api: Router, pool: Pool, ahora: Reloj) {
  api.get('/vuelos/:vueloId/asientos', async (req, res) => {
    res.json(await leerInventario(pool, identificador(req.params.vueloId, 'vueloId'), ahora()));
  });
  api.get('/vuelos/:vueloId/ocupacion', async (req, res) => {
    res.json(await leerOcupacion(pool, identificador(req.params.vueloId, 'vueloId'), ahora()));
  });
}
