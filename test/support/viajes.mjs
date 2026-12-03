import assert from 'node:assert/strict';
import { consulta } from './api.mjs';
import colombia from '../../docs/specs/reservas-vuelos/incrementos/experiencia-nacional/fixtures/colombia.json' with { type: 'json' };

export function operarViaje(escenario, sesion, ruta, method = 'GET', cuerpo) {
  return consulta(escenario, '/api/itinerarios' + ruta, {
    method,
    headers: { ...escenario.cabecerasSesion(sesion), ...(cuerpo === undefined ? {} : { 'content-type': 'application/json' }) },
    body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
  });
}

export const asignaciones = [
  { pasajeroOrden: 1, vueloId: 'DEMO-BM-01', asientoId: '12A' },
  { pasajeroOrden: 2, vueloId: 'DEMO-BM-01', asientoId: '12B' },
  { pasajeroOrden: 1, vueloId: 'DEMO-MB-01', asientoId: '2A' },
  { pasajeroOrden: 2, vueloId: 'DEMO-MB-01', asientoId: '2B' },
];

export async function prepararViaje(escenario, sesion = 'A') {
  const alta = await operarViaje(escenario, sesion, '', 'POST', {
    tipo: 'ida-regreso', idaId: 'DEMO-BM-01', regresoId: 'DEMO-MB-01', cantidadPasajeros: 2,
  });
  assert.equal(alta.estado, 201);
  const ruta = '/' + alta.cuerpo.id;
  const datos = await operarViaje(escenario, sesion, ruta + '/pasajeros', 'PUT', { pasajeros: colombia.pasajeros });
  assert.equal(datos.estado, 200);
  return ruta;
}

export async function elegirVueloOcupacion(pagina, numero) {
  await pagina.getByRole('combobox', { name: 'Vuelo', exact: true }).fill(numero);
  await pagina.getByRole('option', { name: new RegExp('^' + numero + ' ·') }).click();
}
