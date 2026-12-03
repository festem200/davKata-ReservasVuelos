import { expect, test } from '@playwright/test';
import { crearEscenario } from '../support/entorno.mjs';
import { asignaciones, operarViaje, prepararViaje } from '../support/viajes.mjs';

test('dos pasajeros completan un viaje, recargan el pago y recuperan ambos boletos', async ({ browser }) => {
  const entorno = await crearEscenario({ nacional: true });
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
    await pagina.reload();
    for (const campo of ['Tipo de tarjeta', 'Número ficticio', 'Nombre ficticio', 'Vencimiento ficticio', 'Código ficticio']) {
      await expect(pagina.getByLabel(campo, { exact: true }).locator('..').locator('svg[aria-hidden="true"]')).toBeVisible();
    }
    await expect(pagina.getByRole('button', { name: 'Confirmar reserva', exact: true }).locator('svg[aria-hidden="true"]')).toBeVisible();
    await pagina.getByLabel('Tipo de tarjeta').selectOption('credito');
    await pagina.getByLabel('Número ficticio').fill('4111111111111111');
    await pagina.getByLabel('Nombre ficticio').fill('Persona de prueba');
    await pagina.getByLabel('Vencimiento ficticio').fill('12/28');
    await pagina.getByLabel('Código ficticio').fill('123');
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
