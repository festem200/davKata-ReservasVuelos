import type { Router } from 'express';
import type { Pool } from 'pg';
import { identificador } from '../http/errores.ts';
import type { Reloj } from '../infra/reloj.ts';
import { buscarVuelos, validarFiltros } from './busqueda.ts';
import { consultarCatalogo } from './catalogo.ts';
import { leerInventario } from './inventario.ts';
import { leerOcupacion, listarConsultables } from './ocupacion.ts';

export function montarVuelos(api: Router, pool: Pool, ahora: Reloj) {
  api.get('/aeropuertos', async (req, res) => {
    res.json(await consultarCatalogo(pool, req.query.q));
  });
  api.get('/aeropuertos/:codigo/destinos', async (req, res) => {
    res.json(await consultarCatalogo(pool, req.query.q, req.params.codigo));
  });
  api.get('/vuelos', async (req, res) => {
    res.json(await buscarVuelos(pool, validarFiltros(req.query), ahora()));
  });
  api.get('/vuelos/consultables', async (_req, res) => {
    res.json(await listarConsultables(pool, ahora()));
  });
  api.get('/vuelos/:vueloId/asientos', async (req, res) => {
    res.json(await leerInventario(pool, identificador(req.params.vueloId, 'vueloId'), ahora()));
  });
  api.get('/vuelos/:vueloId/ocupacion', async (req, res) => {
    res.json(await leerOcupacion(pool, identificador(req.params.vueloId, 'vueloId'), ahora()));
  });
}
