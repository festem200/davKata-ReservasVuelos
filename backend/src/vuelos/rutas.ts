import type { Router } from 'express';
import type { Pool } from 'pg';
import { ErrorPublico, identificador } from '../http/errores.ts';
import type { Reloj } from '../infra/reloj.ts';
import { buscarVuelos, validarFiltros } from './busqueda.ts';
import { consultarCatalogo } from './catalogo.ts';
import { leerCabina, leerInventario } from './inventario.ts';

export function montarVuelos(api: Router, pool: Pool, ahora: Reloj) {
  api.get('/aeropuertos', async (req, res) => {
    const { q, alcance } = req.query;
    if (alcance !== undefined && alcance !== 'todos') throw new ErrorPublico('ENTRADA_INVALIDA', { campos: ['alcance'] });
    res.json(await consultarCatalogo(pool, q, undefined, alcance === 'todos'));
  });
  api.get('/aeropuertos/:codigo/destinos', async (req, res) => {
    res.json(await consultarCatalogo(pool, req.query.q, req.params.codigo));
  });
  api.get('/vuelos', async (req, res) => {
    res.json(await buscarVuelos(pool, validarFiltros(req.query), ahora()));
  });
  api.get('/vuelos/:vueloId/asientos', async (req, res) => {
    res.json(await leerInventario(pool, identificador(req.params.vueloId, 'vueloId'), ahora()));
  });
  api.get('/vuelos/:vueloId/cabina', async (req, res) => {
    res.json(await leerCabina(pool, identificador(req.params.vueloId, 'vueloId'), ahora()));
  });
}
