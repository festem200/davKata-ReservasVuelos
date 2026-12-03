import { expect, test } from '@playwright/test';
import { crearEscenario, instalarCabinaComercial } from '../support/entorno.mjs';
import { prepararViaje } from '../support/viajes.mjs';
import { consulta } from '../support/api.mjs';

test('la cabina identifica pasajeros y tramos y conserva las plazas que siguen libres', async ({ browser }) => {
  const entorno = await crearEscenario({ nacional: true });
  const contexto = await browser.newContext({ ...entorno.opcionesNavegador('A'), viewport: { width: 320, height: 820 } });
  try {
    const viaje = await prepararViaje(entorno);
    const pagina = await contexto.newPage();
    await pagina.goto(entorno.url + '/viaje' + viaje);
    await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
    await expect(pagina.getByRole('heading', { name: /Cabina de ida/ })).toBeVisible();
    const mapa = pagina.getByRole('group', { name: 'Mapa de cabina' });
    await expect(mapa).toBeVisible();
    await expect(mapa.getByText('Frente del avión', { exact: true })).toBeVisible();
    await expect(mapa.getByText('Parte trasera', { exact: true })).toBeVisible();
    expect(await pagina.locator('.cabina-fuselaje').evaluate((cabina) => cabina.scrollWidth <= cabina.clientWidth)).toBe(true);
    await expect(pagina.getByRole('button', { name: '13C bloqueado' })).toBeDisabled();
    await expect(pagina.getByRole('button', { name: '14F ocupado' })).toBeDisabled();
    const plaza = pagina.getByRole('button', { name: '12A disponible' });
    await plaza.focus();
    await plaza.press('Enter');
    await expect(pagina.getByRole('button', { name: '12A seleccionado' })).toHaveAttribute('aria-pressed', 'true');
    await expect(pagina.getByRole('button', { name: /Pasajero 2/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(pagina.getByRole('button', { name: '12A seleccionado' })).toBeDisabled();
    await expect(pagina.getByRole('button', { name: '12A seleccionado' })).toBeFocused();
    await pagina.getByRole('button', { name: '12B disponible' }).click();
    await pagina.getByRole('button', { name: /Pasajero 1/ }).click();
    await expect(pagina.getByRole('button', { name: '12A seleccionado' })).toBeEnabled();
    await pagina.getByRole('button', { name: 'Cabina de regreso' }).click();
    await pagina.getByRole('button', { name: '2B disponible' }).click();
    await pagina.getByRole('button', { name: 'Cabina de ida' }).click();
    const alta = await consulta(entorno, '/api/vuelos/DEMO-BM-01/asientos/12A/bloqueos', {
      method: 'POST', headers: entorno.cabecerasSesion('B'),
    });
    expect(alta.estado).toBe(201);
    await expect(pagina.getByRole('alert')).toContainText('12A');
    await expect(pagina.getByText('12B', { exact: true }).first()).toBeVisible();
    await expect(pagina.getByRole('button', { name: 'Iniciar pago' })).toBeDisabled();
  } finally {
    await contexto.close();
    await entorno.cerrar();
  }
});

test('la compra permite recorrer las 30 filas y elegir 30F sin selector de fila', async ({ browser }) => {
  const entorno = await crearEscenario({ nacional: true });
  const contexto = await browser.newContext(entorno.opcionesNavegador('A'));
  try {
    await instalarCabinaComercial(entorno, 'DEMO-BM-01');
    const viaje = await prepararViaje(entorno);
    const pagina = await contexto.newPage();
    for (const width of [320, 1440]) {
      await pagina.setViewportSize({ width, height: 820 });
      await pagina.goto(entorno.url + '/viaje' + viaje);
      await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
      const mapa = pagina.getByRole('group', { name: 'Mapa de cabina' });
      await expect(mapa.getByText('Airbus A320', { exact: true })).toBeVisible();
      await expect(mapa.getByRole('combobox')).toHaveCount(0);
      await expect(mapa.getByRole('button')).toHaveCount(180);
      const filas = mapa.getByRole('region', { name: 'Filas de la cabina' });
      expect(await filas.evaluate((el) => el.scrollHeight > el.clientHeight && el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const ultimaPlaza = filas.getByRole('button', { name: '30F disponible', exact: true });
      await filas.focus();
      await filas.press('End');
      await expect(ultimaPlaza).toBeInViewport();
      await ultimaPlaza.focus();
      await ultimaPlaza.press('Enter');
      await expect(filas.getByRole('button', { name: '30F seleccionado', exact: true })).toHaveAttribute('aria-pressed', 'true');
    }
  } finally {
    await contexto.close();
    await entorno.cerrar();
  }
});
