import { expect, test as base } from '@playwright/test';
import { confirmarPago, leerOcupacion, obtenerBloqueo } from '../support/api.mjs';
import { crearEscenario, diezMinutos, diferida, fechaInicial, umbralInactividadDePrueba } from '../support/entorno.mjs';
import { elegirVueloOcupacion } from '../support/viajes.mjs';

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
  if (ruta.endsWith('/ocupacion')) {
    const autenticacion = await pagina.request.post(new URL('/api/admin/sesion', escenario.url).href, {
      data: { usuario: 'operador-demo', credencial: 'solo-para-pruebas-kata' },
    });
    expect(autenticacion.status()).toBe(201);
  }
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

test('un origen desconocido señala el campo que se debe corregir', async ({ escenario, sesiones }) => {
  const pagina = sesiones.comprador;
  await abrirPagina(pagina, escenario, '/');
  const origen = pagina.getByLabel('Origen', { exact: true });
  await origen.fill('ZZZ');
  await pagina.getByLabel('Destino', { exact: true }).fill('MDE');
  await pagina.getByLabel('Fecha', { exact: true }).fill('2026-12-18');
  await pagina.getByRole('button', { name: 'Buscar vuelos' }).click();
  await expect(origen).toHaveAttribute('aria-invalid', 'true', { timeout: 2000 });
  await expect(origen).toHaveAccessibleDescription(/origen/i);
});

test('el mapa avisa cuando pierde por SSE la plaza elegida', async ({ escenario, sesiones }) => {
  const pagina = sesiones.comprador;
  await abrirPagina(pagina, escenario, '/vuelos/V001');
  const sinRecargas = vigilarRecargas(pagina);
  await asiento12A(pagina).click();
  await obtenerBloqueo(escenario, 'B');
  await expect(estadoDe12A(pagina)).toHaveText('bloqueado');
  await expect(pagina.getByRole('alert')).toContainText('Elige otro', { timeout: 2000 });
  await pagina.getByTestId('asiento-12B').click();
  await expect(pagina.getByRole('button', { name: 'Iniciar pago' })).toBeEnabled();
  sinRecargas();
});

test('HU-02.1 seleccionar 12A no cambia la disponibilidad para la otra sesión', async ({ escenario, sesiones }) => {
  const { comprador, observador } = sesiones;
  await abrirPagina(comprador, escenario, '/vuelos/V001');
  await abrirPagina(observador, escenario, '/vuelos/V001');
  await expect(comprador.getByRole('group', { name: 'Mapa de cabina' }).getByText('Frente del avión', { exact: true })).toBeVisible();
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

test.describe('Plazos reales del bloqueo en dos sesiones', () => {
  test.use({ inactividadMaximaMs: 180_000 });
  for (const conEdiciones of [false, true]) {
    test(conEdiciones ? 'ambos mapas liberan a los diez minutos con ediciones' : 'ambos mapas liberan a los tres minutos sin edición',
      async ({ escenario, sesiones }) => {
        const mapas = [sesiones.comprador, sesiones.observador];
        await Promise.all(mapas.map((pagina) => abrirPagina(pagina, escenario, '/vuelos/V001')));
        const sinRecargas = mapas.map(vigilarRecargas);
        const bloqueoId = await obtenerBloqueo(escenario, 'A');
        await Promise.all(mapas.map((pagina) => expect(estadoDe12A(pagina)).toHaveText('bloqueado')));
        if (conEdiciones) {
          const pago = await sesiones.comprador.context().newPage();
          await abrirPagina(pago, escenario, '/pago/' + bloqueoId);
          for (let indice = 1; indice <= 4; indice += 1) {
            escenario.avanzar(120_000);
            const actividad = pago.waitForResponse((respuesta) => respuesta.url().endsWith('/actividad'));
            await pago.getByLabel('Nombre del titular', { exact: true }).fill('Nombre de prueba ' + indice);
            expect((await actividad).status()).toBe(200);
          }
          escenario.avanzar(119_999);
        } else escenario.avanzar(179_999);
        await escenario.procesarVencimientos();
        await Promise.all(mapas.map((pagina) => expect(estadoDe12A(pagina)).toHaveText('bloqueado')));
        escenario.avanzar(1);
        await escenario.procesarVencimientos();
        await Promise.all(mapas.map((pagina) => expect(estadoDe12A(pagina)).toHaveText('disponible')));
        sinRecargas.forEach((verificar) => verificar());
      });
  }
});

test('Chromium usa el día del origen aunque el navegador esté en el día siguiente', async ({ browser }) => {
  const salida = '2026-12-19T03:00:00Z';
  const escenario = await crearEscenario({ modificarDatos: (datos) => {
    datos.vuelos.push({ ...datos.vuelos[0], id: 'V-NOCHE', salida, llegada: '2026-12-19T04:00:00Z' });
    datos.asientos.push({ vueloId: 'V-NOCHE', asientoId: '12A' });
  } });
  const contexto = await browser.newContext({ timezoneId: 'Asia/Tokyo' });
  try {
    escenario.avanzar(Date.parse('2026-12-19T00:30:00Z') - fechaInicial);
    const pagina = await contexto.newPage();
    await abrirPagina(pagina, escenario, '/');
    await pagina.getByLabel('Origen', { exact: true }).fill('BOG');
    await pagina.getByLabel('Destino', { exact: true }).fill('MDE');
    const fecha = pagina.getByLabel('Fecha', { exact: true });
    const buscar = pagina.getByRole('button', { name: 'Buscar vuelos' });
    await fecha.fill('2026-12-17');
    await buscar.click();
    await expect(fecha).toHaveAttribute('aria-invalid', 'true');
    await fecha.fill('2026-12-18');
    await buscar.click();
    await expect(pagina.getByRole('link', { name: 'Elegir vuelo V-NOCHE' })).toBeVisible();
    await expect(pagina.getByRole('link', { name: 'Elegir vuelo V001' })).toHaveCount(0);
  } finally {
    await contexto.close();
    await escenario.cerrar();
  }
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

for (const [tipo, numero] of [['Crédito', '4111111111111111'], ['Débito', '5555555555554444']]) {
  test(`HU-03 confirma con tarjeta de ${tipo.toLowerCase()} y muestra el boleto sin exponer datos`, async ({ escenario, sesiones }) => {
    const { comprador, observador } = sesiones;
    await abrirPagina(comprador, escenario, '/vuelos/V001');
    await asiento12A(comprador).click();
    await comprador.getByRole('button', { name: 'Iniciar pago', exact: true }).click();
    await expect(comprador).toHaveURL(/\/pago\/[\da-f-]+$/);
    const url = comprador.url();
    await expect(comprador.getByRole('heading', { name: 'Pago simulado' })).toBeVisible();
    const vencimiento = await comprador.getByTestId('vence-en').getAttribute('datetime');
    await comprador.reload();
    await expect(comprador.getByTestId('vence-en')).toHaveAttribute('datetime', vencimiento);
    const otraPestana = await comprador.context().newPage();
    await otraPestana.goto(url);
    await expect(otraPestana.getByTestId('vence-en')).toHaveAttribute('datetime', vencimiento);
    await expect(otraPestana.getByText('Usa únicamente datos de tarjeta ficticios.', { exact: true })).toHaveCount(0);
    await observador.goto(url);
    await expect(observador.getByRole('alert')).toContainText('No se pudo abrir');
    await expect(observador.getByRole('button', { name: 'Confirmar reserva' })).toHaveCount(0);

    const solicitudes = [];
    otraPestana.on('request', (solicitud) => solicitudes.push(solicitud));
    const tipoTarjeta = otraPestana.getByLabel('Tipo de tarjeta', { exact: true });
    await expect(tipoTarjeta).toHaveCSS('appearance', 'none', { timeout: 2000 });
    await tipoTarjeta.selectOption({ label: tipo });
    await otraPestana.getByLabel('Número de tarjeta', { exact: true }).fill(numero);
    await otraPestana.getByLabel('Nombre del titular', { exact: true }).fill('Pasajera de prueba');
    const caducidad = otraPestana.getByLabel('Vencimiento', { exact: true });
    await caducidad.fill('1230');
    await expect(caducidad).toHaveValue('12/30');
    const codigoSeguridad = otraPestana.getByLabel('Código de seguridad', { exact: true });
    await expect(codigoSeguridad).toHaveAttribute('type', 'password');
    await codigoSeguridad.fill('9876');
    await otraPestana.getByRole('button', { name: 'Confirmar reserva' }).click();
    await expect(otraPestana.getByRole('heading', { name: 'Boleto de reserva' })).toBeVisible();
    const codigo = await otraPestana.getByTestId('codigo-reserva').textContent();
    expect(codigo).toMatch(/^\d{6}$/);
    const escrituras = solicitudes.filter((solicitud) => solicitud.method() === 'POST');
    const actividades = escrituras.filter((solicitud) => solicitud.url().endsWith('/actividad'));
    const confirmaciones = escrituras.filter((solicitud) => solicitud.url().endsWith('/confirmacion'));
    const boleto = await (await confirmaciones[0].response()).json();
    expect(boleto.referencia).toBe(codigo);
    expect(await escenario.leerReservasConfirmadas('V001', '12A')).toEqual([{ codigoReserva: boleto.codigoReserva }]);
    expect(actividades.length).toBeGreaterThan(0);
    expect(actividades.every((solicitud) => solicitud.postData() === null)).toBe(true);
    expect(confirmaciones.map((solicitud) => solicitud.postDataJSON())).toEqual([{ pagoFicticio: true }]);
    expect(solicitudes.every((solicitud) => new URL(solicitud.url()).origin === escenario.url)).toBe(true);
    expect(escrituras.length).toBe(actividades.length + confirmaciones.length);
  });
}

test('HU-01 rechaza una fecha pasada y revalida la salida al abrir un resultado', async ({ escenario, sesiones }) => {
  const pagina = sesiones.comprador;
  await abrirPagina(pagina, escenario, '/');
  await pagina.getByLabel('Origen', { exact: true }).fill('BOG');
  await pagina.getByLabel('Destino', { exact: true }).fill('MDE');
  const fecha = pagina.getByLabel('Fecha', { exact: true });
  const buscar = pagina.getByRole('button', { name: 'Buscar vuelos', exact: true });
  await fecha.fill('2026-12-14');
  await buscar.click();
  await expect(pagina.getByRole('alert')).toContainText('día actual del aeropuerto de origen');
  await fecha.fill('2026-12-18');
  await buscar.click();
  const resultado = pagina.getByRole('link', { name: 'Elegir vuelo V001', exact: true });
  await expect(resultado).toBeVisible();
  escenario.avanzar(Date.parse(escenario.datos.vuelos[0].salida) - fechaInicial + 1);
  await resultado.click();
  await expect(pagina.getByRole('alert')).toContainText('Este vuelo ya salió');
  await expect(pagina.getByRole('link', { name: 'Elegir otro vuelo' })).toBeVisible();
});

test('HU-04 recupera un bloqueo ocurrido durante la desconexión SSE', async ({ escenario, sesiones }) => {
  const pagina = sesiones.observador;
  await abrirPagina(pagina, escenario, '/vuelos/V001/ocupacion');
  await comprobarOcupacion(pagina, { disponibles: 3, bloqueados: 0, ocupados: 0 });
  const comprobarSinRecargas = vigilarRecargas(pagina);
  const permitirReconectar = diferida();
  let intento = 0;
  await pagina.route('**/api/admin/vuelos/V001/eventos', async (ruta) => {
    if (++intento === 1) {
      await ruta.fulfill({ status: 503 });
      return;
    }
    await permitirReconectar.promise;
    await ruta.continue();
  });
  try {
    await escenario.reiniciarAplicacion();
    await expect(pagina.getByRole('status')).toContainText('Reconectando');
    await expect.poll(() => intento).toBeGreaterThan(0);
    await obtenerBloqueo(escenario, 'A');
    await comprobarOcupacion(pagina, { disponibles: 3, bloqueados: 0, ocupados: 0 });
  } finally {
    permitirReconectar.resolve();
  }
  await comprobarOcupacion(pagina, { disponibles: 2, bloqueados: 1, ocupados: 0 });
  comprobarSinRecargas();
});

test('HU-04 cambia de vuelo sin aplicar los cambios del anterior', async ({ escenario, sesiones }) => {
  const pagina = sesiones.observador;
  await abrirPagina(pagina, escenario, '/ocupacion');
  await elegirVueloOcupacion(pagina, 'V001');
  await expect(pagina).toHaveURL(/\/vuelos\/V001\/ocupacion$/);
  await comprobarOcupacion(pagina, { disponibles: 3, bloqueados: 0, ocupados: 0 });
  const comprobarSinRecargas = vigilarRecargas(pagina);
  await elegirVueloOcupacion(pagina, 'V002');
  await expect(pagina).toHaveURL(/\/vuelos\/V002\/ocupacion$/);
  await comprobarOcupacion(pagina, { disponibles: 0, bloqueados: 0, ocupados: 0 });
  await obtenerBloqueo(escenario, 'A');
  await comprobarOcupacion(pagina, { disponibles: 0, bloqueados: 0, ocupados: 0 });
  await pagina.goBack();
  await comprobarOcupacion(pagina, { disponibles: 2, bloqueados: 1, ocupados: 0 });
  comprobarSinRecargas();
});

test('HU-04 ofrece otro vuelo al abrir una salida pasada', async ({ escenario, sesiones }) => {
  const pagina = sesiones.observador;
  escenario.avanzar(Date.parse(escenario.datos.vuelos[0].salida) - fechaInicial + 1);
  await abrirPagina(pagina, escenario, '/vuelos/V001/ocupacion');
  await expect(pagina.getByRole('alert')).toContainText('Este vuelo ya salió');
  await pagina.getByRole('combobox', { name: 'Vuelo', exact: true }).fill('V001');
  await expect(pagina.getByText('Sin coincidencias.')).toBeVisible();
  await elegirVueloOcupacion(pagina, 'V004');
  await expect(pagina).toHaveURL(/\/vuelos\/V004\/ocupacion$/);
  await comprobarOcupacion(pagina, { disponibles: 0, bloqueados: 0, ocupados: 0 });
});
