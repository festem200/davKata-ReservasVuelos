import { expect, test } from '@playwright/test';
import { crearEscenario } from '../support/entorno.mjs';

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
    await page.getByRole('button', { name: 'Elegir vuelo DEMO-MC-01' }).click();
    await expect(page).toHaveURL(/\/viaje\/[a-f0-9-]+$/);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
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
