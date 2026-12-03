import { expect, test } from '@playwright/test';
import { crearEscenario } from '../support/entorno.mjs';
import { consulta } from '../support/api.mjs';

test('el panel exige ingreso y refleja en vivo el asiento exacto del vuelo seleccionado', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true, inactividadMaximaMs: 180_000 });
  try {
    await page.goto(entorno.url + '/admin/vuelos/DEMO-BM-01/ocupacion');
    await expect(page).toHaveURL(/\/admin\/ingreso/);
    await expect(page).toHaveTitle(/DaviAir/);
    await expect(page.getByRole('banner').getByRole('link', { name: 'DaviAir', exact: true })).toBeVisible();
    const tituloIngreso = page.getByRole('heading', { name: 'Ingreso administrativo' });
    const ilustracion = page.getByRole('heading', { name: 'Operación de vuelos en vivo' });
    for (const width of [320, 375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const [panel, lateral] = await Promise.all([tituloIngreso.boundingBox(), ilustracion.boundingBox()]);
      expect(panel).not.toBeNull();
      expect(lateral).not.toBeNull();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      if (width <= 375) expect(panel.y).toBeLessThan(lateral.y);
      if (width >= 1024) expect(lateral.x).toBeLessThan(panel.x);
    }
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
