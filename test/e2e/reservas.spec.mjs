import { expect, test as base } from '@playwright/test';
import { confirmarPago, leerOcupacion, obtenerBloqueo } from '../support/api.mjs';
import { crearEscenario, diezMinutos, umbralInactividadDePrueba } from '../support/entorno.mjs';

const test = base.extend({
  inactividadMaximaMs: [null, { option: true }],
  escenario: async ({ inactividadMaximaMs }, use) => {
    const escenario = await crearEscenario({ inactividadMaximaMs });
    try {
      await use(escenario);
    } finally {
      await escenario.cerrar();
    }
  },
  sesiones: async ({ browser, escenario }, use) => {
    const comprador = await browser.newContext(escenario.opcionesNavegador('A'));
    try {
      const observador = await browser.newContext(escenario.opcionesNavegador('B'));
      try {
        await use({ comprador: await comprador.newPage(), observador: await observador.newPage() });
      } finally {
        await observador.close();
      }
    } finally {
      await comprador.close();
    }
  },
});

async function abrirPagina(pagina, escenario, ruta) {
  const respuesta = await pagina.goto(new URL(ruta, escenario.url).href);
  expect(respuesta?.status(), `La pantalla ${ruta} debe estar disponible.`).toBe(200);
}

function vigilarRecargas(pagina) {
  let recargas = 0;
  pagina.on('domcontentloaded', () => { recargas += 1; });
  return () => expect(recargas, 'La actualización debe ocurrir sin recargar la página.').toBe(0);
}

function asiento12A(pagina) {
  return pagina.getByTestId('asiento-12A');
}

function estadoDe12A(pagina) {
  return pagina.getByTestId('estado-12A');
}

async function comprobarOcupacion(pagina, esperada) {
  for (const [estado, total] of Object.entries(esperada)) {
    await expect(pagina.getByTestId(`ocupacion-${estado}`)).toHaveText(String(total));
  }
}

for (const nuevoEstado of ['retrasado', 'cancelado', 'agotado']) {
  test(`HU-01.2 la lista muestra un vuelo ${nuevoEstado} sin recargar`, async ({ escenario, sesiones }) => {
    const pagina = sesiones.observador;
    await abrirPagina(pagina, escenario, '/');
    await pagina.getByLabel('Origen', { exact: true }).fill('BOG');
    await pagina.getByLabel('Destino', { exact: true }).fill('MDE');
    await pagina.getByLabel('Fecha', { exact: true }).fill('2026-12-18');
    await pagina.getByRole('button', { name: 'Buscar vuelos', exact: true }).click();
    const estado = pagina.getByTestId('estado-vuelo-V001');
    await expect(estado).toHaveText(/^programado$/i);

    const comprobarSinRecargas = vigilarRecargas(pagina);
    await escenario.cambiarEstadoVuelo('V001', nuevoEstado);
    await expect(estado).toHaveText(new RegExp(`^${nuevoEstado}$`, 'i'));
    comprobarSinRecargas();
  });
}

test('HU-02.1 seleccionar 12A no cambia la disponibilidad para la otra sesión', async ({ escenario, sesiones }) => {
  const { comprador, observador } = sesiones;
  await abrirPagina(comprador, escenario, '/vuelos/V001');
  await abrirPagina(observador, escenario, '/vuelos/V001');
  await expect(estadoDe12A(observador)).toHaveText(/^disponible$/i);
  const antes = await leerOcupacion(escenario);

  const comprobarSinRecargas = vigilarRecargas(observador);
  await asiento12A(comprador).click();
  await expect(asiento12A(comprador)).toHaveAttribute('aria-pressed', 'true');
  await expect(estadoDe12A(observador)).toHaveText(/^disponible$/i);
  expect(await leerOcupacion(escenario)).toEqual(antes);
  comprobarSinRecargas();
});

test('HU-02.2 la otra sesión ve el bloqueo cuando el comprador inicia el pago', async ({ escenario, sesiones }) => {
  const { comprador, observador } = sesiones;
  await abrirPagina(comprador, escenario, '/vuelos/V001');
  await abrirPagina(observador, escenario, '/vuelos/V001');
  await expect(estadoDe12A(observador)).toHaveText(/^disponible$/i);

  const comprobarSinRecargas = vigilarRecargas(observador);
  await asiento12A(comprador).click();
  await comprador.getByRole('button', { name: 'Iniciar pago', exact: true }).click();
  await expect(estadoDe12A(observador)).toHaveText(/^bloqueado$/i);
  comprobarSinRecargas();
});

async function comprobarLiberacionDelMapa(escenario, pagina, plazo) {
  await abrirPagina(pagina, escenario, '/vuelos/V001');
  await expect(estadoDe12A(pagina)).toHaveText(/^disponible$/i);
  const comprobarSinRecargas = vigilarRecargas(pagina);
  await obtenerBloqueo(escenario, 'A');
  await expect(estadoDe12A(pagina)).toHaveText(/^bloqueado$/i);

  escenario.avanzar(plazo);
  await escenario.procesarVencimientos();
  await expect(estadoDe12A(pagina)).toHaveText(/^disponible$/i);
  await expect(asiento12A(pagina)).toBeEnabled();
  comprobarSinRecargas();
}

test('HU-02.4 el mapa vuelve a habilitar 12A cuando vence el bloqueo', async ({ escenario, sesiones }) => {
  await comprobarLiberacionDelMapa(escenario, sesiones.observador, diezMinutos);
});

test.describe('Liberación anticipada', () => {
  test.use({ inactividadMaximaMs: umbralInactividadDePrueba });

  test('HU-02.5 el mapa vuelve a habilitar 12A al cumplirse el umbral simulado', async ({ escenario, sesiones }) => {
    await comprobarLiberacionDelMapa(escenario, sesiones.observador, umbralInactividadDePrueba);
  });
});

test('HU-03.2 la otra sesión ve 12A ocupado y deja de poder seleccionarlo', async ({ escenario, sesiones }) => {
  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  const pagina = sesiones.observador;
  await abrirPagina(pagina, escenario, '/vuelos/V001');
  await expect(estadoDe12A(pagina)).toHaveText(/^bloqueado$/i);

  const comprobarSinRecargas = vigilarRecargas(pagina);
  const confirmacion = await confirmarPago(escenario, 'A', bloqueoId);
  expect(confirmacion.cuerpo.codigoReserva).toBeTruthy();
  await expect(estadoDe12A(pagina)).toHaveText(/^ocupado$/i);
  await expect(asiento12A(pagina)).toBeDisabled();
  comprobarSinRecargas();
});

test('HU-04.4 la ocupación refleja bloqueo, liberación y confirmación en vivo', async ({ escenario, sesiones }) => {
  const pagina = sesiones.observador;
  await abrirPagina(pagina, escenario, '/vuelos/V001/ocupacion');
  await comprobarOcupacion(pagina, { disponibles: 3, bloqueados: 0, ocupados: 0 });

  const comprobarSinRecargas = vigilarRecargas(pagina);
  await obtenerBloqueo(escenario, 'A');
  await comprobarOcupacion(pagina, { disponibles: 2, bloqueados: 1, ocupados: 0 });

  escenario.avanzar(diezMinutos);
  await escenario.procesarVencimientos();
  await comprobarOcupacion(pagina, { disponibles: 3, bloqueados: 0, ocupados: 0 });

  const bloqueoId = await obtenerBloqueo(escenario, 'A');
  await comprobarOcupacion(pagina, { disponibles: 2, bloqueados: 1, ocupados: 0 });
  const confirmacion = await confirmarPago(escenario, 'A', bloqueoId);
  expect(confirmacion.cuerpo.codigoReserva).toBeTruthy();
  await comprobarOcupacion(pagina, { disponibles: 2, bloqueados: 0, ocupados: 1 });
  comprobarSinRecargas();
});
