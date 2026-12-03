import { expect, test } from '@playwright/test';
import { crearEscenario } from '../support/entorno.mjs';
import { prepararViaje } from '../support/viajes.mjs';

test('dos pasajeros completan un viaje, recargan el pago y recuperan ambos boletos', async ({ browser }) => {
  const entorno = await crearEscenario({ nacional: true });
  const contexto = await browser.newContext(entorno.opcionesNavegador('A'));
  try {
    const viaje = await prepararViaje(entorno);
    const pagina = await contexto.newPage();
    await pagina.goto(entorno.url + '/viaje' + viaje);
    const primero = pagina.getByRole('group', { name: 'Pasajero 1' });
    await expect(primero.getByLabel('Cédula', { exact: true })).toBeVisible();
    await expect(primero.getByLabel('Correo', { exact: true })).toBeVisible();
    await expect(primero.getByLabel('Teléfono', { exact: true })).toBeVisible();
    await expect(pagina.getByText('Usa únicamente datos ficticios.', { exact: true })).toHaveCount(0);
    const cedula = primero.getByLabel('Cédula');
    await cedula.fill('invalido');
    await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
    await expect(cedula).toHaveAttribute('aria-invalid', 'true');
    await cedula.fill('10001');
    await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
    await pagina.getByRole('button', { name: '12A disponible' }).click();
    await pagina.getByRole('button', { name: /Pasajero 2/ }).click();
    await pagina.getByRole('button', { name: '12B disponible' }).click();
    await pagina.getByRole('button', { name: 'Cabina de regreso' }).click();
    await pagina.getByRole('button', { name: '2B disponible' }).click();
    await pagina.getByRole('button', { name: /Pasajero 1/ }).click();
    await pagina.getByRole('button', { name: '2A disponible' }).click();
    await pagina.getByRole('button', { name: 'Volver a pasajeros' }).click();
    await expect(cedula).toHaveValue('10001');
    await pagina.getByRole('button', { name: 'Continuar a asientos' }).click();
    await pagina.getByRole('button', { name: 'Iniciar pago' }).click();
    await expect(pagina).toHaveURL(/\/viaje\/[a-f0-9-]+\/pago/);
    await expect(pagina.getByTestId('resumen-total')).toContainText('850.000');
    await pagina.reload();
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
    await pagina.reload();
    await expect(pagina.getByRole('heading', { name: /Boleto del pasajero/ })).toHaveCount(2);
  } finally {
    await contexto.close();
    await entorno.cerrar();
  }
});
