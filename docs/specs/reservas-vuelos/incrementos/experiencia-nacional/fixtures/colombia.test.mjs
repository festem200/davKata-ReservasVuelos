import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const muestra = JSON.parse(await readFile(new URL('./colombia.json', import.meta.url)));
const aeropuertos = new Map(muestra.aeropuertos.map((aeropuerto) => [aeropuerto.codigo, aeropuerto]));
const vuelos = new Map(muestra.vuelos.map((vuelo) => [vuelo.id, vuelo]));
const cabinas = new Map(muestra.cabinas.map((cabina) => [cabina.id, cabina]));
const pasajeros = new Map(muestra.pasajeros.map((pasajero) => [pasajero.id, pasajero]));
const ruta = ({ origen, destino }) => origen + '-' + destino;
const rutas = new Set(muestra.rutas.map(ruta));
const plazas = (cabina) => cabina.filas.flatMap((fila) => fila.plazas.map((columna) => fila.numero + columna));
const normalizar = (texto) => texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

test('los aeropuertos y trayectos forman un catálogo colombiano con procedencia', () => {
  assert.match(muestra.procedencia.url, /datos\.gov\.co\/d\/gb6w-ynu4$/);
  assert.equal(muestra.procedencia.licencia, 'CC BY-SA 4.0');
  assert.equal(aeropuertos.size, muestra.aeropuertos.length);
  assert.equal(rutas.size, muestra.rutas.length);
  for (const aeropuerto of aeropuertos.values()) {
    assert.equal(aeropuerto.pais, 'CO');
    assert.match(aeropuerto.codigo, /^[A-Z]{3}$/);
    assert.ok(aeropuerto.nombre && aeropuerto.ciudadServida && aeropuerto.municipio);
  }
  for (const trayecto of muestra.rutas) {
    assert.ok(aeropuertos.has(trayecto.origen) && aeropuertos.has(trayecto.destino));
    assert.notEqual(trayecto.origen, trayecto.destino);
    assert.ok(rutas.has(ruta({ origen: trayecto.destino, destino: trayecto.origen })), 'Falta el regreso de ' + ruta(trayecto));
  }
});

test('las consultas de Bogotá y Medellín y el cambio de origen tienen datos comprobables', () => {
  for (const [codigo, consultas] of [['BOG', muestra.escenarios.consultasOrigen], ['MDE', muestra.escenarios.consultasMedellin]]) {
    const aeropuerto = aeropuertos.get(codigo);
    const etiqueta = [aeropuerto.codigo, aeropuerto.nombre, aeropuerto.ciudadServida, aeropuerto.municipio].join(' ');
    for (const consulta of consultas) assert.ok(normalizar(etiqueta).includes(normalizar(consulta)), consulta);
  }
  const { anterior, nuevo, destinoInvalido, destinoCompatible } = muestra.escenarios.cambioOrigen;
  assert.ok(rutas.has(anterior + '-' + destinoInvalido));
  assert.ok(!rutas.has(nuevo + '-' + destinoInvalido));
  assert.ok(rutas.has(anterior + '-' + destinoCompatible) && rutas.has(nuevo + '-' + destinoCompatible));
});

test('las salidas simuladas cubren los trayectos sin duplicar códigos', () => {
  assert.equal(vuelos.size, muestra.vuelos.length);
  assert.ok(new Set(muestra.vuelos.map((vuelo) => vuelo.origen)).size >= 2);
  assert.ok(new Set(muestra.vuelos.map((vuelo) => vuelo.destino)).size >= 3);
  for (const vuelo of vuelos.values()) {
    assert.ok(rutas.has(ruta(vuelo)));
    assert.ok(Date.parse(vuelo.salida) > Date.parse(muestra.reloj));
    assert.ok(Date.parse(vuelo.llegada) > Date.parse(vuelo.salida));
    assert.ok(Number.isInteger(vuelo.tarifaCOP) && vuelo.tarifaCOP >= 0);
    assert.ok(cabinas.has(vuelo.cabinaId));
  }
  const { origen, destino, fecha } = muestra.escenarios.sinVuelos;
  assert.ok(rutas.has(ruta({ origen, destino })));
  assert.ok(!muestra.vuelos.some((vuelo) => vuelo.origen === origen && vuelo.destino === destino && vuelo.salida.startsWith(fecha)));
});

test('las cabinas preservan filas y pasillos y los estados solo pertenecen a plazas reales', () => {
  assert.equal(cabinas.size, muestra.cabinas.length);
  for (const cabina of cabinas.values()) {
    assert.ok(cabina.gruposColumnas.length >= 2);
    const columnas = new Set(cabina.gruposColumnas.flat());
    assert.equal(columnas.size, cabina.gruposColumnas.flat().length);
    const inventario = plazas(cabina);
    assert.equal(new Set(inventario).size, inventario.length);
    for (const fila of cabina.filas) assert.ok(fila.plazas.every((columna) => columnas.has(columna)));
  }
  for (const vuelo of vuelos.values()) {
    const inventario = plazas(cabinas.get(vuelo.cabinaId));
    for (const [plaza, estado] of Object.entries(vuelo.plazasNoDisponibles)) {
      assert.ok(inventario.includes(plaza));
      assert.ok(['bloqueado', 'ocupado'].includes(estado));
    }
  }
});

test('el viaje de ida y regreso asigna cuatro plazas distintas y suma los importes en COP', () => {
  const { idaId, regresoId, regresoIncompatibleId, asignaciones, totalCOP } = muestra.escenarios.idaRegreso;
  const ida = vuelos.get(idaId);
  const regreso = vuelos.get(regresoId);
  const incompatible = vuelos.get(regresoIncompatibleId);
  assert.equal(regreso.origen, ida.destino);
  assert.equal(regreso.destino, ida.origen);
  assert.ok(Date.parse(regreso.salida) > Date.parse(ida.llegada));
  assert.ok(Date.parse(incompatible.salida) < Date.parse(ida.llegada));
  assert.equal(asignaciones.length, 4);
  assert.equal(new Set(asignaciones.map((a) => a.vueloId + '/' + a.asientoId)).size, 4);
  assert.equal(new Set(asignaciones.map((a) => a.pasajeroId + '/' + a.vueloId)).size, 4);
  for (const asignacion of asignaciones) {
    assert.ok(pasajeros.has(asignacion.pasajeroId));
    assert.ok([idaId, regresoId].includes(asignacion.vueloId));
    const vuelo = vuelos.get(asignacion.vueloId);
    assert.ok(plazas(cabinas.get(vuelo.cabinaId)).includes(asignacion.asientoId));
    assert.ok(!vuelo.plazasNoDisponibles[asignacion.asientoId]);
  }
  assert.equal(asignaciones.reduce((total, a) => total + vuelos.get(a.vueloId).tarifaCOP, 0), totalCOP);
});

test('el asiento en conflicto y el panel parten de una instantánea con tres estados', () => {
  const panel = muestra.escenarios.panel;
  const vuelo = vuelos.get(panel.vueloId);
  assert.notEqual(vuelo.cabinaId, vuelos.get(panel.otroVueloId).cabinaId);
  const resumen = { disponibles: 0, bloqueados: 0, ocupados: 0 };
  for (const plaza of plazas(cabinas.get(vuelo.cabinaId))) {
    const estado = vuelo.plazasNoDisponibles[plaza] ?? 'disponible';
    resumen[estado + 's'] += 1;
  }
  assert.deepEqual(resumen, panel.totalesIniciales);
  const conflicto = muestra.escenarios.conflicto;
  assert.equal(conflicto.asientoCompartido, panel.asientoId);
  for (const plaza of [conflicto.asientoCompartido, conflicto.asientoQueSigueLibre]) {
    assert.ok(plazas(cabinas.get(vuelo.cabinaId)).includes(plaza));
    assert.ok(!vuelo.plazasNoDisponibles[plaza]);
  }
});

test('los pasajeros de prueba están identificados como ficticios y usan correos reservados', () => {
  assert.equal(pasajeros.size, 2);
  assert.ok(muestra.procedencia.simulados.includes('pasajeros'));
  for (const pasajero of pasajeros.values()) {
    assert.match(pasajero.nombre, /Demo$/);
    assert.match(pasajero.documentoDemo, /^0{6}\d{4}$/);
    assert.match(pasajero.correoDemo, /@example\.test$/);
  }
});
