import { expect, test } from '@playwright/test';
import { crearEscenario } from '../support/entorno.mjs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

export async function escogerAeropuerto(pagina, etiqueta, termino, codigo) {
  const campo = pagina.getByRole('combobox', { name: etiqueta });
  await campo.fill(termino);
  await pagina.getByRole('option', { name: new RegExp(codigo) }).click();
}

test('el buscador nacional admite teclado, teléfono, cambio de origen y una búsqueda de solo ida', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true });
  try {
    await page.setViewportSize({ width: 375, height: 780 });
    await page.goto(entorno.url);
    await expect(page.getByText('Campaña de demostración')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Buscar vuelos', exact: true }).locator('svg[aria-hidden="true"]')).toBeVisible();
    const origen = page.getByRole('combobox', { name: 'Origen' });
    await origen.fill('Bogota');
    await origen.press('ArrowDown');
    await origen.press('Enter');
    await expect(origen).toHaveValue(/Bogotá.*BOG/);
    await escogerAeropuerto(page, 'Destino', 'Cali', 'CLO');
    await escogerAeropuerto(page, 'Origen', 'Medellin', 'MDE');
    await expect(page.getByRole('combobox', { name: 'Destino' })).toHaveValue('');
    await escogerAeropuerto(page, 'Destino', 'Cartagena', 'CTG');
    await page.getByLabel('Salida', { exact: true }).fill('2026-12-16');
    await page.getByRole('button', { name: 'Buscar vuelos' }).click();
    await expect(page.getByText('No hay salidas para esta fecha.')).toBeVisible();
    await page.getByRole('button', { name: 'Editar búsqueda' }).click();
    await expect(page.getByLabel('Salida', { exact: true })).toHaveValue('2026-12-16');
    await page.getByLabel('Salida', { exact: true }).fill('2026-12-15');
    await page.getByRole('button', { name: 'Buscar vuelos' }).click();
    const cabecera = page.locator('header').filter({ has: page.getByRole('heading', { name: 'Vuelos de ida', exact: true }) });
    await expect(cabecera).toHaveCSS('background-image', /cartagena/);
    await expect(cabecera.getByText('Cartagena', { exact: true })).toBeVisible();
    await expect(cabecera.locator('time')).toHaveAttribute('datetime', '2026-12-15');
    const opcion = page.getByRole('button', { name: 'Elegir vuelo DEMO-MC-01' });
    const tarjeta = page.getByRole('listitem').filter({ has: opcion });
    await expect(tarjeta.locator('time')).toHaveCount(2);
    await expect(tarjeta.getByText(/^COP\s/)).toBeVisible();
    await opcion.click();
    await expect(page).toHaveURL(/\/viaje\/[a-f0-9-]+$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    await entorno.cerrar();
  }
});

test('la búsqueda nacional señala la fecha rechazada y conserva la ruta', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true });
  try {
    await page.goto(entorno.url);
    await escogerAeropuerto(page, 'Origen', 'Bogotá', 'BOG');
    await escogerAeropuerto(page, 'Destino', 'Medellín', 'MDE');
    const fecha = page.getByLabel('Salida', { exact: true });
    await fecha.fill('2026-12-01');
    await page.getByRole('button', { name: 'Buscar vuelos' }).click();
    await expect(fecha).toHaveAttribute('aria-invalid', 'true', { timeout: 2000 });
    await expect(fecha).toHaveAccessibleDescription(/fecha/i);
    await expect(page.getByRole('combobox', { name: 'Destino', exact: true })).toHaveValue(/Medellín/);
  } finally {
    await entorno.cerrar();
  }
});

test('el calendario de demo permite elegir una salida del 31 de diciembre', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true });
  try {
    const base = new URL(process.env.TEST_DATABASE_URL);
    const esquema = await entorno.conClienteDePruebas(async (cliente) =>
      (await cliente.query('SELECT current_schema() AS nombre')).rows[0].nombre);
    base.searchParams.set('options', '-c search_path=' + esquema);
    await promisify(execFile)(process.execPath, ['backend/src/demo.ts', '2026-12'], {
      env: { ...process.env, DATABASE_URL: base.href },
    });
    await page.goto(entorno.url);
    await escogerAeropuerto(page, 'Origen', 'Bogotá', 'BOG');
    await escogerAeropuerto(page, 'Destino', 'Cali', 'CLO');
    await page.getByLabel('Salida', { exact: true }).fill('2026-12-31');
    await page.getByRole('button', { name: 'Buscar vuelos' }).click();
    await expect(page.getByRole('button', { name: /Elegir vuelo L10/ })).toHaveCount(3);
    await page.getByRole('button', { name: 'Elegir vuelo L101', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Pasajeros', exact: true })).toBeVisible();
  } finally {
    await entorno.cerrar();
  }
});

test('la ida y regreso identifica el tramo inverso que sale demasiado temprano', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true });
  try {
    await page.goto(entorno.url);
    await page.getByLabel('Ida y regreso').check();
    await escogerAeropuerto(page, 'Origen', 'Bogotá', 'BOG');
    await escogerAeropuerto(page, 'Destino', 'Medellín', 'MDE');
    await page.getByLabel('Salida', { exact: true }).fill('2026-12-15');
    await page.getByLabel('Regreso', { exact: true }).fill('2026-12-15');
    await page.getByRole('button', { name: 'Buscar vuelos' }).click();
    await page.getByRole('button', { name: 'Elegir vuelo DEMO-BM-01' }).click();
    await expect(page.getByRole('heading', { name: 'Vuelos de regreso' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Elegir vuelo DEMO-MB-00' })).toBeDisabled();
    await expect(page.getByText('Sale antes de que termine la ida.')).toBeVisible();
  } finally {
    await entorno.cerrar();
  }
});

test('un vuelo de ida que pierde elegibilidad devuelve al tramo que hay que cambiar', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true });
  try {
    await page.goto(entorno.url);
    await page.getByLabel('Ida y regreso').check();
    await escogerAeropuerto(page, 'Origen', 'Bogotá', 'BOG');
    await escogerAeropuerto(page, 'Destino', 'Cali', 'CLO');
    await page.getByLabel('Salida', { exact: true }).fill('2026-12-15');
    await page.getByLabel('Regreso', { exact: true }).fill('2026-12-17');
    await page.getByRole('button', { name: 'Buscar vuelos' }).click();
    await page.getByRole('button', { name: 'Elegir vuelo DEMO-BL-01', exact: true }).click();
    await entorno.cambiarEstadoVuelo('DEMO-BL-01', 'cancelado');
    await page.getByRole('button', { name: 'Elegir vuelo DEMO-LB-01', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Vuelos de ida' })).toBeVisible({ timeout: 2000 });
    await expect(page.getByRole('alert')).toContainText('El vuelo de ida ya no está disponible.');
  } finally {
    await entorno.cerrar();
  }
});

for (const [origen, destino, ida, regreso] of [
  [['Bogotá', 'BOG'], ['Cali', 'CLO'], 'DEMO-BL-01', 'DEMO-LB-01'],
  [['Medellín', 'MDE'], ['Cartagena', 'CTG'], 'DEMO-MC-01', 'DEMO-CM-01'],
]) {
  test('se puede elegir el regreso de ' + destino[0] + ' a ' + origen[0] + ' y avanzar a Pasajeros', async ({ page }) => {
    const entorno = await crearEscenario({ nacional: true });
    try {
      await page.setViewportSize({ width: 375, height: 780 });
      await page.goto(entorno.url);
      await page.getByLabel('Ida y regreso').check();
      await escogerAeropuerto(page, 'Origen', ...origen);
      await escogerAeropuerto(page, 'Destino', ...destino);
      await page.getByLabel('Salida', { exact: true }).fill('2026-12-15');
      await page.getByLabel('Regreso', { exact: true }).fill('2026-12-17');
      await page.getByRole('button', { name: 'Buscar vuelos' }).click();
      const consultaRegreso = page.waitForResponse((respuesta) => {
        const url = new URL(respuesta.url());
        return url.pathname === '/api/vuelos' && url.searchParams.get('origen') === destino[1]
          && url.searchParams.get('destino') === origen[1];
      });
      await page.getByRole('button', { name: 'Elegir vuelo ' + ida, exact: true }).click();

      expect((await consultaRegreso).status()).toBe(200);
      const opciones = page.getByRole('region', { name: 'Vuelos de regreso', exact: true });
      await expect(opciones.locator('header time')).toHaveAttribute('datetime', '2026-12-17');
      await expect(opciones.getByRole('alert')).toHaveCount(0);
      await opciones.getByRole('button', { name: 'Elegir vuelo ' + regreso, exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Pasajeros', exact: true })).toBeVisible();
      const resumen = page.getByRole('region', { name: 'Vuelos elegidos', exact: true });
      await expect(resumen.getByRole('heading', { name: 'Ida · Vuelo ' + ida })).toBeVisible();
      await expect(resumen.getByRole('heading', { name: 'Regreso · Vuelo ' + regreso })).toBeVisible();
    } finally {
      await entorno.cerrar();
    }
  });
}

test('los controles del buscador se redistribuyen sin superponerse en ambos tipos de viaje', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true });
  try {
    await page.goto(entorno.url);
    for (const ancho of [320, 375, 600, 768, 1024, 1280, 1440, 1920]) {
      await page.setViewportSize({ width: ancho, height: 860 });
      for (const tipo of ['Ida y regreso', 'Solo ida']) {
        await page.getByLabel(tipo, { exact: true }).check();
        const medidas = await page.locator('.campos-busqueda').evaluate((cuadricula) => {
          const zona = cuadricula.getBoundingClientRect();
          const controles = [...cuadricula.querySelectorAll('input, button[type="submit"]')].map((elemento) => {
            const rect = elemento.getBoundingClientRect();
            const label = elemento.closest('label') ?? elemento.labels?.[0];
            return { nombre: label?.textContent.trim() ?? elemento.textContent.trim(),
              x: rect.left, y: rect.top, right: rect.right, bottom: rect.bottom, alto: rect.height };
          });
          const fuera = controles.filter((c) => c.x < zona.left - 1 || c.right > zona.right + 1 || c.alto < 44).map((c) => c.nombre);
          const superpuestos = controles.flatMap((a, i) => controles.slice(i + 1).filter((b) =>
            Math.min(a.right, b.right) - Math.max(a.x, b.x) > 1 &&
            Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y) > 1
          ).map((b) => a.nombre + ' con ' + b.nombre));
          return { superpuestos, fuera, filas: new Set(controles.map((c) => Math.round(c.bottom))).size,
            desborde: document.documentElement.scrollWidth > innerWidth };
        });
        expect(medidas.superpuestos, ancho + ' px, ' + tipo).toEqual([]);
        expect(medidas.fuera, ancho + ' px, ' + tipo).toEqual([]);
        expect(medidas.desborde, ancho + ' px, ' + tipo).toBe(false);
        if (ancho === 1440 && tipo === 'Ida y regreso') expect(medidas.filas).toBeGreaterThan(1);
        if (ancho === 1440 && tipo === 'Solo ida') expect(medidas.filas).toBe(1);
      }
    }
  } finally {
    await entorno.cerrar();
  }
});

test('la portada y la búsqueda usan transiciones que respetan el movimiento reducido', async ({ page }) => {
  const entorno = await crearEscenario({ nacional: true });
  try {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      await page.emulateMedia({ reducedMotion });
      await page.goto(entorno.url);
      const conMovimiento = reducedMotion === 'no-preference';
      const portada = page.getByRole('region', { name: 'Vuela por Colombia', exact: true });
      const formulario = portada.locator('form');
      await expect(portada).toBeVisible();
      const animada = (elemento) => elemento.evaluate((el) => getComputedStyle(el).animationName !== 'none');
      expect(await animada(formulario)).toBe(conMovimiento);

      const origen = page.getByRole('combobox', { name: 'Origen' });
      await origen.fill('Bogota');
      const sugerencias = page.getByRole('listbox', { name: 'Origen' });
      await expect(sugerencias).toBeVisible();
      expect(await animada(sugerencias)).toBe(conMovimiento);
      await origen.press('Escape');
      await expect(sugerencias).toBeHidden();
      await expect(origen).toBeFocused();
      await origen.press('ArrowDown');
      await origen.press('Enter');
      await escogerAeropuerto(page, 'Destino', 'Medellin', 'MDE');
      await page.getByLabel('Salida', { exact: true }).fill('2026-12-15');
      await page.getByRole('button', { name: 'Buscar vuelos' }).click();

      const resultados = page.getByRole('region', { name: 'Vuelos de ida', exact: true });
      await expect(resultados.getByRole('heading')).toBeFocused();
      expect(await animada(resultados)).toBe(conMovimiento);
      await expect(resultados.getByRole('button', { name: 'Elegir vuelo DEMO-BM-01' })).toBeVisible();
      await resultados.getByRole('button', { name: 'Editar búsqueda' }).click();
      await expect(portada.getByRole('heading')).toBeFocused();
      await expect(page.getByLabel('Salida', { exact: true })).toHaveValue('2026-12-15');
    }
  } finally {
    await entorno.cerrar();
  }
});
