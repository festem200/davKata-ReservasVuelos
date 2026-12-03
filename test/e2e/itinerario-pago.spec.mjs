import { expect, test } from '@playwright/test';
import { crearEscenario } from '../support/entorno.mjs';
import { asignaciones, operarViaje, prepararViaje } from '../support/viajes.mjs';

test('Pasajeros muestra los vuelos elegidos y permite cambiar un horario conservando el formulario', async ({ browser }) => {
  const entorno = await crearEscenario({ nacional: true });
  const contexto = await browser.newContext(entorno.opcionesNavegador('A'));
  try {
    const viaje = await prepararViaje(entorno);
    const pagina = await contexto.newPage();
    await pagina.goto(entorno.url + '/viaje' + viaje);
    const resumen = pagina.getByRole('region', { name: 'Vuelos elegidos', exact: true });
    await expect(resumen.getByRole('heading', { name: 'Ida · Vuelo DEMO-BM-01' })).toBeVisible();
    await expect(resumen.getByText('Bogotá', { exact: true }).first()).toBeVisible();
    await expect(resumen.locator('time').first()).toHaveAttribute('datetime', /2026-12-15T13:30/);
    const nombre = pagina.getByRole('group', { name: 'Pasajero 1' }).getByLabel('Nombre', { exact: true });
    await nombre.fill('Nombre digitado');

    await resumen.getByRole('button', { name: 'Cambiar horario de ida', exact: true }).click();
    const opciones = pagina.getByRole('region', { name: 'Vuelos de ida', exact: true });
    await expect(opciones.locator('header time')).toHaveAttribute('datetime', '2026-12-15');
    await opciones.getByRole('button', { name: 'Elegir vuelo DEMO-BM-02', exact: true }).click();
    await expect(resumen.getByRole('heading', { name: 'Ida · Vuelo DEMO-BM-02' })).toBeVisible();
    await expect(resumen.getByRole('heading', { name: 'Regreso · Vuelo DEMO-MB-01' })).toBeVisible();
    await expect(nombre).toHaveValue('Nombre digitado');
    expect((await operarViaje(entorno, 'A', viaje)).cuerpo.idaId).toBe('DEMO-BM-02');

    await resumen.getByRole('button', { name: 'Cambiar horario de regreso', exact: true }).click();
    await expect(pagina.getByRole('heading', { name: 'Vuelos de regreso', exact: true })).toBeVisible();
    await pagina.getByRole('button', { name: 'Volver a pasajeros', exact: true }).click();
    await expect(nombre).toHaveValue('Nombre digitado');
  } finally {
    await contexto.close();
    await entorno.cerrar();
  }
});

test('dos pasajeros completan un viaje, recargan el pago y recuperan ambos boletos', async ({ browser }) => {
  const entorno = await crearEscenario({ nacional: true, inactividadMaximaMs: 180_000 });
  const contexto = await browser.newContext(entorno.opcionesNavegador('A'));
  try {
    const viaje = await prepararViaje(entorno);
    const pagina = await contexto.newPage();
    await pagina.goto(entorno.url + '/viaje' + viaje);
    const primero = pagina.getByRole('group', { name: 'Pasajero 1' });
    for (const campo of ['Nombre', 'Apellidos', 'Cédula', 'Correo', 'Teléfono']) {
      await expect(primero.getByLabel(campo, { exact: true }).locator('..').locator('svg[aria-hidden="true"]')).toBeVisible();
    }
    await expect(pagina.getByText('Usa únicamente datos ficticios.', { exact: true })).toHaveCount(0);
    const cedula = primero.getByLabel('Cédula');
    await cedula.fill('invalido');
    await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
    await expect(cedula).toHaveAttribute('aria-invalid', 'true');
    await cedula.fill('10001');
    const cedulaSegunda = pagina.getByRole('group', { name: 'Pasajero 2' }).getByLabel('Cédula');
    await cedulaSegunda.fill(' 10001 ');
    await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
    await expect(cedulaSegunda).toHaveAttribute('aria-invalid', 'true');
    await expect(cedulaSegunda).toHaveAccessibleDescription('Esta cédula ya está registrada en esta reserva.');
    await expect(cedula).toHaveValue('10001');
    await cedulaSegunda.fill('10002');
    await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
    const pasajero1 = pagina.getByRole('button', { name: /Pasajero 1/ });
    const pasajero2 = pagina.getByRole('button', { name: /Pasajero 2/ });
    for (const width of [320, 1440]) {
      await pagina.setViewportSize({ width, height: 900 });
      for (const pasajero of [pasajero1, pasajero2]) await expect(pasajero.locator('svg[aria-hidden="true"]')).toBeVisible();
      expect(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
    await expect(pagina.getByRole('button', { name: 'Iniciar pago', exact: true }).locator('svg[aria-hidden="true"]')).toBeVisible();
    await pagina.getByRole('button', { name: '12A disponible' }).click();
    await expect(pasajero2).toHaveAttribute('aria-pressed', 'true');
    await pagina.getByRole('button', { name: '12B disponible' }).click();
    await pagina.getByRole('button', { name: 'Cabina de regreso' }).click();
    await expect(pasajero1).toHaveAttribute('aria-pressed', 'true');
    await pagina.getByRole('button', { name: '2A disponible' }).click();
    await expect(pasajero2).toHaveAttribute('aria-pressed', 'true');
    await pagina.getByRole('button', { name: '2B disponible' }).click();
    await pagina.getByRole('button', { name: 'Volver a pasajeros' }).click();
    await expect(cedula).toHaveValue('10001');
    await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
    await pagina.getByRole('button', { name: 'Iniciar pago' }).click();
    await expect(pagina).toHaveURL(/\/viaje\/[a-f0-9-]+\/pago/);
    await expect(pagina.getByTestId('resumen-total')).toContainText('850.000');
    const resumen = pagina.getByRole('region', { name: 'Resumen del viaje', exact: true });
    const tarjeta = pagina.getByRole('region', { name: 'Datos de la tarjeta', exact: true });
    await expect(resumen.getByRole('heading', { name: /Ida · Vuelo/ })).toBeVisible();
    await expect(resumen.getByRole('heading', { name: /Regreso · Vuelo/ })).toBeVisible();
    await expect(resumen.getByText('Bogotá', { exact: true }).first()).toBeVisible();
    await expect(resumen.getByText('Asiento 12A', { exact: true })).toBeVisible();
    await expect(resumen.locator('time')).toHaveCount(4);
    await expect(pagina.getByRole('region', { name: 'Plazos de la reserva' }).locator('time')).toHaveCount(2);
    const tipo = tarjeta.getByLabel('Tipo de tarjeta', { exact: true });
    const numero = tarjeta.getByLabel('Número de tarjeta', { exact: true });
    for (const width of [320, 375, 1440]) {
      await pagina.setViewportSize({ width, height: 900 });
      expect(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const [viajeCaja, tarjetaCaja] = await Promise.all([resumen.boundingBox(), tarjeta.boundingBox()]);
      if (width <= 375) expect(viajeCaja.y + viajeCaja.height).toBeLessThan(tarjetaCaja.y);
      else expect(viajeCaja.x + viajeCaja.width).toBeLessThan(tarjetaCaja.x);
      const [tipoCaja, numeroCaja] = await Promise.all([tipo.boundingBox(), numero.boundingBox()]);
      expect(tipoCaja.height).toBeGreaterThanOrEqual(44);
      expect(tipoCaja.height).toBeCloseTo(numeroCaja.height);
      await expect(tipo).toHaveCSS('border-color', await numero.evaluate((campo) => getComputedStyle(campo).borderColor));
    }
    await expect(tipo).toHaveCSS('appearance', 'none', { timeout: 2000 });
    await pagina.reload();
    await expect(pagina.getByRole('heading', { name: 'Pago simulado', exact: true })).toBeVisible();
    await expect(pagina.getByText('Usa únicamente datos de tarjeta ficticios.', { exact: true })).toHaveCount(0);
    for (const campo of ['Tipo de tarjeta', 'Número de tarjeta', 'Nombre del titular', 'Vencimiento', 'Código de seguridad']) {
      const etiqueta = pagina.locator('label').filter({ has: pagina.getByLabel(campo, { exact: true }) });
      await expect(etiqueta.locator('svg[aria-hidden="true"]')).toBeVisible();
    }
    await expect(pagina.getByRole('button', { name: 'Confirmar reserva', exact: true }).locator('svg[aria-hidden="true"]')).toBeVisible();
    await pagina.getByLabel('Tipo de tarjeta').selectOption('credito');
    await pagina.getByLabel('Número de tarjeta', { exact: true }).fill('4111111111111111');
    await pagina.getByLabel('Nombre del titular', { exact: true }).fill('Persona de prueba');
    const vencimiento = pagina.getByLabel('Vencimiento', { exact: true });
    await vencimiento.pressSequentially('09');
    await expect(vencimiento).toHaveValue('09/', { timeout: 2000 });
    await expect(vencimiento).toHaveAttribute('inputmode', 'numeric');
    await vencimiento.press('Backspace');
    await expect(vencimiento).toHaveValue('09');
    await vencimiento.press('Backspace');
    await expect(vencimiento).toHaveValue('0');
    await vencimiento.pressSequentially('928');
    await expect(vencimiento).toHaveValue('09/28');
    await vencimiento.fill('1328');
    await expect(vencimiento).toHaveValue('13/28');
    expect(await vencimiento.evaluate((campo) => campo.checkValidity())).toBe(false);
    await vencimiento.selectText();
    await pagina.keyboard.insertText('0928');
    await expect(vencimiento).toHaveValue('09/28');
    const codigoSeguridad = pagina.getByLabel('Código de seguridad', { exact: true });
    await expect(codigoSeguridad).toHaveAttribute('type', 'password', { timeout: 2000 });
    await expect(codigoSeguridad).toHaveAttribute('inputmode', 'numeric');
    await codigoSeguridad.fill('12');
    expect(await codigoSeguridad.evaluate((campo) => campo.checkValidity())).toBe(false);
    await codigoSeguridad.fill('123');
    expect(await codigoSeguridad.evaluate((campo) => campo.checkValidity())).toBe(true);
    const confirmada = pagina.waitForRequest((r) => r.url().endsWith('/pago/confirmacion') && r.method() === 'POST');
    await pagina.getByRole('button', { name: 'Confirmar reserva' }).click();
    expect((await confirmada).postDataJSON()).toEqual({ pagoFicticio: true });
    await expect(pagina.getByRole('heading', { name: 'Reserva confirmada' })).toBeVisible();
    await expect(pagina.getByRole('heading', { name: /Boleto del pasajero/ })).toHaveCount(2);
    const referenciaViaje = pagina.getByTestId('referencia-viaje');
    const referenciasBoleto = pagina.getByTestId('referencia-boleto');
    await expect(referenciaViaje).toHaveText(/^\d{6}$/);
    await expect(referenciasBoleto).toHaveText(Array(4).fill(/^\d{6}$/));
    const referencia = await referenciaViaje.textContent();
    const boletos = await referenciasBoleto.allTextContents();
    await pagina.reload();
    await expect(pagina.getByRole('heading', { name: /Boleto del pasajero/ })).toHaveCount(2);
    await expect(referenciaViaje).toHaveText(referencia);
    await expect(referenciasBoleto).toHaveText(boletos);
  } finally {
    await contexto.close();
    await entorno.cerrar();
  }
});

test('el bloqueo vencido permite volver a la cabina del viaje con sus pasajeros', async ({ browser }) => {
  const entorno = await crearEscenario({ nacional: true, inactividadMaximaMs: 180_000 });
  const contexto = await browser.newContext(entorno.opcionesNavegador('A'));
  try {
    const ruta = await prepararViaje(entorno);
    expect((await operarViaje(entorno, 'A', ruta + '/bloqueos', 'POST', { asignaciones })).estado).toBe(201);
    entorno.avanzar(180_000);
    const pagina = await contexto.newPage();
    await pagina.goto(entorno.url + '/viaje' + ruta + '/pago');
    await pagina.getByRole('button', { name: 'Volver a elegir asientos', exact: true }).click();
    await expect(pagina).toHaveURL(/\/viaje\/[0-9a-f-]+\?paso=asientos$/);
    expect(new URL(pagina.url()).pathname).not.toBe('/viaje' + ruta);
    await expect(pagina.getByRole('button', { name: /Pasajero 2/ })).toBeVisible();
    await expect(pagina.getByRole('button', { name: '12A disponible', exact: true })).toBeVisible();
    await expect(pagina.getByRole('button', { name: 'Iniciar pago', exact: true })).toBeDisabled();
  } finally {
    await contexto.close();
    await entorno.cerrar();
  }
});

test('el comprobante muestra horarios, importe por pasajero y respeta movimiento reducido', async ({ browser }) => {
  const entorno = await crearEscenario({ nacional: true });
  const contexto = await browser.newContext({ ...entorno.opcionesNavegador('A'), reducedMotion: 'reduce', viewport: { width: 375, height: 850 } });
  try {
    const viaje = await prepararViaje(entorno);
    expect((await operarViaje(entorno, 'A', viaje + '/bloqueos', 'POST', { asignaciones })).estado).toBe(201);
    expect((await operarViaje(entorno, 'A', viaje + '/pago/confirmacion', 'POST', { pagoFicticio: true })).estado).toBe(201);
    const pagina = await contexto.newPage();
    await pagina.goto(entorno.url + '/viaje' + viaje + '/pago');
    await expect(pagina.getByText('Gracias por confiar en nosotros. Disfruta tu vuelo.')).toBeVisible();
    const itinerario = pagina.getByRole('region', { name: 'Tu itinerario' });
    await expect(itinerario.locator('time')).toHaveCount(4);
    const comprobante = pagina.getByRole('region', { name: 'Comprobante de pago simulado' });
    await expect(comprobante.getByText(/425[.\s]000/)).toHaveCount(2);
    await expect(comprobante.getByText(/850[.\s]000/)).toBeVisible();
    await expect(itinerario.locator('.trayecto-avion').first()).toHaveCSS('animation-name', 'none');
    expect(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  } finally {
    await contexto.close();
    await entorno.cerrar();
  }
});
