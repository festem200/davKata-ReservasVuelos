import { expect, test } from '@playwright/test';
import { crearEscenario } from '../support/entorno.mjs';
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
    await pagina.getByRole('button', { name: /Pasajero 2/ }).click();
    await expect(pagina.getByRole('button', { name: '12A seleccionado' })).toBeDisabled();
    await pagina.getByRole('button', { name: '12B disponible' }).click();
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
