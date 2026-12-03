import { expect, test } from '@playwright/test';
import { crearEscenario } from '../support/entorno.mjs';
import { consulta } from '../support/api.mjs';

test('el panel exige ingreso y refleja en vivo el asiento exacto del vuelo seleccionado', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true, inactividadMaximaMs: 180_000 });
  try {
    await page.goto(entorno.url + '/admin/vuelos/DEMO-BM-01/ocupacion');
    await expect(page).toHaveURL(/\/admin\/ingreso/);
    await page.getByLabel('Usuario').fill('operador-demo');
    await page.getByLabel('Contraseña').fill('solo-para-pruebas-kata');
    await page.getByRole('button', { name: 'Ingresar' }).click();
    await expect(page.getByRole('img', { name: '12A disponible' })).toBeVisible();
    const alta = await consulta(entorno, '/api/vuelos/DEMO-BM-01/asientos/12A/bloqueos', {
      method: 'POST', headers: entorno.cabecerasSesion('A'),
    });
    expect(alta.estado).toBe(201);
    await expect(page.getByRole('img', { name: '12A bloqueado' })).toBeVisible();
    await expect(page.getByTestId('ocupacion-bloqueados')).toHaveText('2');
    entorno.avanzar(180_000);
    await entorno.procesarVencimientos();
    await expect(page.getByRole('img', { name: '12A disponible' })).toBeVisible();
    const nuevo = await consulta(entorno, '/api/vuelos/DEMO-BM-01/asientos/12A/bloqueos', {
      method: 'POST', headers: entorno.cabecerasSesion('A'),
    });
    const pago = await consulta(entorno, '/api/bloqueos/' + nuevo.cuerpo.bloqueoId + '/confirmacion', {
      method: 'POST',
      headers: { ...entorno.cabecerasSesion('A'), 'content-type': 'application/json' },
      body: JSON.stringify({ pagoFicticio: true }),
    });
    expect(pago.estado).toBe(201);
    await expect(page.getByRole('img', { name: '12A ocupado' })).toBeVisible();
    await expect(page.getByTestId('ocupacion-ocupados')).toHaveText('2');
    await page.getByLabel('Vuelo', { exact: true }).selectOption('DEMO-MB-01');
    await expect(page.getByRole('img', { name: '2A disponible' })).toBeVisible();
    await expect(page.getByRole('img', { name: '12A ocupado' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page.getByRole('heading', { name: 'Ingreso administrativo' })).toBeVisible();
  } finally {
    await entorno.cerrar();
  }
});
