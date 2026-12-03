# Tareas de experiencia nacional

Entradas [especificación](spec.md), [plan](plan.md), [datos](data-model.md), [contratos](contracts/ui.md)
y [guía de validación](quickstart.md).

El incremento continúa después de T054. `[P]` permite trabajo paralelo tras completar los
prerrequisitos y cuando se usan archivos distintos. US1 a US4 corresponden a HU-01 a HU-04 de este
incremento. Cada bloque registra el rojo antes del cambio y la evidencia en verde al cierre.

## Fase 1. Preparación y fundamentos

- [X] T055 [P] Agregar el caso rojo de migración compatible en `backend/test/persistencia.test.mjs`. Partir de vuelos, plazas y reservas existentes, verificar las nuevas relaciones y volver a leer sus códigos e inventario.
- [X] T056 [P] Ampliar el caso rojo de carga mensual en `backend/test/demo.test.mjs` para FR-023 y SC-010. Comprobar los 31 días de diciembre de 2026 para las seis rutas de FR-015, con tres horarios distintos y dos plazas iniciales por salida como mínimo. Repetir la carga y verificar cero duplicados y la conservación de códigos, estados, plazas y reservas previas.
- [X] T057 Incorporar en `backend/db/migrations/003_catalogo_cabina.sql` el catálogo y las cabinas según [los campos](data-model.md#entidades-y-relaciones) de `Aeropuerto.codigo`, `Aeropuerto.nombre`, `Aeropuerto.ciudadServida`, `Aeropuerto.municipio`, `Aeropuerto.pais`, `Aeropuerto.zonaHoraria`, `RutaNacional.origen`, `RutaNacional.destino`, `RutaNacional.fuente`, `ConfiguracionCabina.id`, `ConfiguracionCabina.filas`, `ConfiguracionCabina.columnas`, `ConfiguracionCabina.pasillos`, `Vuelo.configuracionCabinaId`, `AsientoVuelo.vueloId`, `AsientoVuelo.asientoId`, `AsientoVuelo.fila` y `AsientoVuelo.columna`. Verificar T055.
- [X] T058 [P] Escribir el rojo del borrador propio en `backend/test/itinerarios-api.test.mjs`. Cubrir regreso temprano, campos de pasajero incompletos, cantidad incompatible y acceso desde otra sesión.
- [X] T059 Agregar el esquema de itinerarios y pasajeros en `backend/db/migrations/004_itinerarios.sql` según [el modelo](data-model.md#entidades-y-relaciones) de `Itinerario.id`, `Itinerario.sesionTitularId`, `Itinerario.tipo`, `Itinerario.idaId`, `Itinerario.regresoId`, `Itinerario.cantidadPasajeros`, `Itinerario.estado`, `Pasajero.itinerarioId`, `Pasajero.orden`, `Pasajero.nombre`, `Pasajero.apellidos`, `Pasajero.documentoDemo`, `Pasajero.correoDemo` y `Pasajero.telefonoDemo`.
- [X] T060 Exponer el borrador privado y el registro de pasajeros en `backend/src/reservas/itinerario.ts`, `backend/src/reservas/rutas.ts` y `backend/src/app.ts`. Integrar el catálogo y los itinerarios de prueba de `docs/specs/reservas-vuelos/incrementos/experiencia-nacional/fixtures/colombia.json` en `backend/test/adaptador.ts`. Pasar T058.

## Fase 2. US1 · Catálogo, portada y selección de vuelos

**Prueba independiente.** Buscar desde Bogotá por nombre, seleccionar ida y regreso, rechazar un
regreso anterior, cambiar origen y comprobar los destinos y el caso sin salidas.

- [X] T061 [P] Escribir pruebas rojas en `backend/test/vuelos-api.test.mjs` para catálogo nacional, filtro por texto y código, rutas por origen, fechas, capacidad y errores por campo. Usar los escenarios del fixture.
- [X] T062 [P] Escribir pruebas rojas en `test/e2e/busqueda-nacional.spec.mjs` para teclado, teléfono, dos modos de viaje, conservación de filtros, regreso temporalmente inválido y portada con campaña simulada.
- [X] T063 Adaptar `backend/src/demo.ts` para que `npm run demo:seed -- 2026-12` cargue al menos tres salidas simuladas diarias por cada una de las seis rutas de FR-015, del 1 al 31 de diciembre inclusive, con tarifa COP e inventario inicial para dos pasajeros. Registrar la atribución del catálogo. Preservar el calendario y los códigos existentes de BOG a MDE y CTG, junto con sus estados, plazas y reservas. Pasar T056.
- [X] T064 Implementar catálogo, destinos dependientes y selección elegible de vuelo en `backend/src/vuelos/catalogo.ts`, `backend/src/vuelos/busqueda.ts` y `backend/src/vuelos/rutas.ts`. Pasar T061.
- [X] T065 Implementar portada, selectores accesibles y pasos de ida y regreso en `frontend/src/vuelos/busqueda.tsx`, `frontend/src/vuelos/selector-aeropuerto.tsx`, `frontend/src/vuelos/portada.tsx` y `frontend/src/estilos.css`. Conservar los mensajes por campo y la actualización de estados.
- [X] T066 Cerrar HU-01 en verde en `backend/test/vuelos-api.test.mjs`, `backend/test/demo.test.mjs` y `test/e2e/busqueda-nacional.spec.mjs`. Refactorizar y registrar los resultados en `docs/bitacora.md`.

## Fase 3. US2 · Cabina y bloqueo de conjunto

**Prueba independiente.** Con un itinerario preparado, elegir una plaza por viajero y tramo.
Competir por una plaza en dos órdenes y verificar que quien pierde no bloquea una plaza adicional.

- [X] T067 [P] Escribir el rojo del conjunto en `backend/test/reservas-api.test.mjs`, `backend/test/vencimiento.test.mjs` y `backend/test/bloqueos-actividad.test.mjs`. Verificar colisión parcial, competencia individual y agrupada, dos órdenes, vencimientos 3/10, recuperación y aviso posterior al commit.
- [X] T068 [P] Escribir el rojo de los mapas en `test/e2e/cabina-reservas.spec.mjs`. Cubrir dos cabinas, elección por pasajero y tramo, intento de asignar una plaza dos veces, cambio remoto e identificación de la selección invalidada.
- [X] T069 Implementar la lectura de cabina del comprador en `backend/src/vuelos/inventario.ts` y `backend/src/vuelos/rutas.ts`. Derivar los espacios y plazas de la configuración y el inventario real, incluidas las filas legadas.
- [X] T070 Unificar la admisión FIFO de solicitudes individuales y de conjunto en `backend/src/reservas/cola.ts` y `backend/src/reservas/servicio.ts`. Registrar turno antes del primer trabajo asíncrono y mantener reproducibles las pruebas en ambos órdenes.
- [X] T071 Agregar en `backend/db/migrations/005_bloqueos_viaje.sql` y `backend/src/reservas/servicio.ts` el bloqueo atómico según [el modelo](data-model.md#entidades-y-relaciones) de `ConjuntoBloqueo.id`, `ConjuntoBloqueo.itinerarioId`, `ConjuntoBloqueo.sesionTitularId`, `ConjuntoBloqueo.concedidoEn`, `ConjuntoBloqueo.venceEn`, `ConjuntoBloqueo.ultimaEdicionEn`, `ConjuntoBloqueo.estado`, `Asignacion.itinerarioId`, `Asignacion.pasajeroOrden`, `Asignacion.vueloId`, `Asignacion.asientoId` y `Asignacion.bloqueoId`.
- [X] T072 Conectar vigencia, actividad y liberación del conjunto en `backend/src/reservas/rutas.ts`, `backend/src/reservas/actividad.ts`, `backend/src/reservas/expiraciones.ts` y `backend/src/actualizaciones/canal.ts`. Publicar después del commit y pasar T067.
- [X] T073 Construir la cabina 2D compartida y el resumen de asignaciones en `frontend/src/reservas/cabina.tsx`, `frontend/src/reservas/mapa.tsx` y `frontend/src/reservas/estado-mapa.ts`. Pasar T068 y registrar HU-02 en `docs/bitacora.md`.

## Fase 4. US3 · Pasajeros, pago ficticio y confirmación

**Prueba independiente.** Registrar dos pasajeros, simular el pago de cuatro asignaciones y
comprobar total, boletos, privacidad, reintento y cero confirmaciones parciales.

- [X] T074 [P] Escribir el rojo del pago agrupado en `backend/test/confirmacion.test.mjs`. Cubrir titularidad, vencimiento leído tras adquirir filas y releer el bloqueo, vuelo no elegible, confirmación repetida y cero reservas parciales.
- [X] T075 [P] Escribir el rojo del asistente en `test/e2e/itinerario-pago.spec.mjs`. Verificar pasajeros, retroceso, campos inválidos, reanudación, pago ficticio, total y boletos por viajero.
- [X] T076 Añadir el registro en `backend/db/migrations/006_confirmacion_viaje.sql` e implementar la confirmación en `backend/src/reservas/pago.ts` y `backend/src/reservas/rutas.ts`, según [el modelo](data-model.md#entidades-y-relaciones) de `ConfirmacionViaje.itinerarioId`, `ConfirmacionViaje.codigoConfirmacion`, `ConfirmacionViaje.totalCOP` y `ConfirmacionViaje.confirmadaEn`. Pasar T074.
- [X] T077 Implementar pasajeros, navegación, pago y boletos del itinerario en `frontend/src/reservas/pasajeros.tsx`, `frontend/src/reservas/itinerario.tsx`, `frontend/src/reservas/pago.tsx`, `frontend/src/reservas/boleto.tsx` y `frontend/src/main.tsx`. Reusar el contexto de la sesión titular y mantener la tarjeta en la vista.
- [X] T078 Pasar `test/e2e/itinerario-pago.spec.mjs` en verde. Verificar la regresión de la compra individual en `test/e2e/reservas.spec.mjs` y registrar HU-03 en `docs/bitacora.md`.

## Fase 5. US4 · Acceso administrativo y ocupación de cabina

**Prueba independiente.** Ingresar como administrador y observar la plaza que otra sesión bloquea,
libera y confirma. Recuperar un cambio al reconectar y verificar el rechazo tras cerrar sesión.

- [X] T079 [P] Escribir el rojo de autenticación y datos protegidos en `backend/test/admin-sesion.test.mjs` y `backend/test/ocupacion-api.test.mjs`. Cubrir credenciales, enlace, tiempo de sesión, cierre con stream activo, campos privados e instantánea coherente.
- [X] T080 [P] Escribir el rojo del panel en `test/e2e/ocupacion-admin.spec.mjs`. Cubrir el ingreso, acceso directo, dos cabinas, bloqueo, liberación, ocupación, corte y cambio de vuelo.
- [X] T081 Incorporar sesión y cuenta administrativa en `backend/db/migrations/007_administracion.sql`, `backend/src/admin/sesion.ts` y `backend/src/admin/rutas.ts`, según [el modelo](data-model.md#entidades-y-relaciones) de `Administrador.id`, `Administrador.usuario`, `Administrador.hashCredencial`, `Administrador.habilitado`, `SesionAdmin.tokenHash`, `SesionAdmin.administradorId`, `SesionAdmin.venceEn` y `SesionAdmin.revocadaEn`.
- [X] T082 Proteger rutas privadas y suscripción, calcular mapa y totales juntos y cerrar streams al revocar o vencer la sesión en `backend/src/admin/rutas.ts`, `backend/src/vuelos/ocupacion.ts`, `backend/src/actualizaciones/rutas.ts` y `backend/src/app.ts`. Pasar T079.
- [X] T083 Migrar la vista operativa a las rutas de administración en `frontend/src/admin/ingreso.tsx`, `frontend/src/vuelos/ocupacion.tsx`, `frontend/src/actualizaciones/estado-en-vivo.ts` y `frontend/src/main.tsx`. Reusar la cabina en modo consulta y distinguir pérdida de sesión de desconexión. Pasar T080 y registrar HU-04 en `docs/bitacora.md`.

## Fase 6. Verificación de entrega

- [X] T084 Ejecutar la validación completa de `docs/specs/reservas-vuelos/incrementos/experiencia-nacional/quickstart.md`. Cargar el calendario mensual, verificar SC-010 y seleccionar un vuelo del 31 de diciembre. Comprobar salidas pasadas, redistribución del buscador en ocho anchos sin cruces entre controles, cabina a 320 píxeles, cliente y administrador, compra individual y agrupada, y migración sobre reservas previas.
- [X] T085 Documentar en `README.md` y `docs/bitacora.md` la carga comprobada, el arranque del administrador de demo, los comandos de prueba y la evidencia de cada historia. Publicar mediante PR a `integration`.

## Ajuste de la cabina comercial

- [X] T086 Cargar la [configuración comercial documentada](research.md#capacidad-de-la-demo-comercial) en `backend/db/migrations/` y `backend/src/demo.ts`. Comprobar 30 filas, 180 plazas y un pasillo en la demo, y preservar las reservas y bloqueos al actualizar vuelos anteriores. Mostrar el modelo y verificar la selección de la fila 30 en `test/e2e/cabina-reservas.spec.mjs`.
- [X] T087 Aplicar la identidad DaviAir al encabezado, la búsqueda, la selección y el panel en `frontend/src/`. Adaptar el ingreso en `frontend/src/admin/ingreso.tsx` y verificar distribución móvil y de escritorio, credenciales y acceso al panel en `test/e2e/ocupacion-admin.spec.mjs`.
- [X] T088 Reforzar la identidad DaviAir de la portada y aplicar transiciones breves al buscador, sugerencias y resultados en `frontend/src/vuelos/portada.tsx` y `frontend/src/estilos.css`. Comprobar movimiento reducido, foco al cambiar de paso y distribución adaptable en `test/e2e/busqueda-nacional.spec.mjs`.
- [X] T089 Distribuir la cabina completa a la izquierda y la información del vuelo a la derecha en `frontend/src/vuelos/ocupacion.tsx`. Usar el desplazamiento de la página sin selector de fila en el panel. Separar la flecha del selector de vuelo del borde y del texto. Verificar el A320 de 180 plazas y la distribución adaptable en `test/e2e/ocupacion-admin.spec.mjs`.
- [X] T090 Activar al siguiente pasajero pendiente al asignar un asiento por tramo y conservar la edición manual. Validar cédulas repetidas dentro del viaje al guardar pasajeros y antes del bloqueo agrupado. Comprobar la interfaz y el contrato de la API con dos pasajeros.
- [X] T091 Retirar **Ir a la fila** de la cabina de compra y verificar que se pueda recorrer hasta 30F y seleccionar la plaza con el teclado en móvil y escritorio.
- [X] T092 Añadir un avatar a los pasajeros de la cabina e iconos alusivos junto al texto de los campos y botones de acción. Verificar búsqueda, pasajeros, compra, pago e ingreso administrativo con sus nombres accesibles.
- [X] T093 Generar referencias persistentes de seis dígitos para el viaje y los boletos, incluidas las confirmaciones anteriores. Conservar las claves existentes y comprobar formato, unicidad y reintento.
- [X] T094 Separar el número y la fecha en Ocupación. Incorporar un buscador con sugerencias y filtros combinables de fecha, origen y destino. Conservar la cabina activa y verificar el cambio de vuelo por teclado y puntero.
- [X] T095 Organizar la confirmación con imagen de DaviAir, ruta animada por tramo y comprobante con importe por pasajero y total COP persistido. Probar la confirmación, la recarga y el movimiento reducido.
- [X] T096 Simplificar las etiquetas del formulario de pago y retirar el aviso repetido. Verificar los recorridos de pago individual y agrupado.
- [X] T097 Reorganizar el resumen de pago agrupado con tarjetas por tramo, pasajeros y asientos, total en COP y plazos separados del formulario. Verificar el orden y la distribución en móvil y escritorio.
- [X] T098 Añadir el icono de pestaña de DaviAir a la plantilla principal y comprobar que se carga desde el navegador.
- [X] T099 Ilustrar la cabecera de resultados de ida y regreso y separar los horarios, número de vuelo, duración y tarifa de las opciones. Verificar la selección en la presentación adaptable.
- [X] T100 Mostrar los vuelos elegidos en Pasajeros y permitir volver directo a los horarios de cada tramo. Conservar los datos digitados y las elecciones compatibles al regresar al formulario.
- [X] T101 Mostrar el ingreso o el cierre de sesión en el botón rojo redondeado del encabezado, según el estado de la sesión. Retirar el cierre duplicado de Ocupación.
- [X] T102 Completar las rutas inversas Cali a Bogotá y Cartagena a Medellín con tres horarios simulados diarios cada una. Recargar diciembre sin duplicar salidas ni alterar reservas y verificar que la selección Bogotá a Cali y regreso llega a Pasajeros.
- [X] T103 Unificar la altura, el borde, la flecha y el foco de Tipo de tarjeta con el resto del formulario en pago individual y agrupado. Verificar en móvil y escritorio.
- [X] T104 Dar formato MM/AA al vencimiento al digitar o pegar, insertar la barra al completar el mes y conservar la edición con retroceso y la validación del campo.
- [X] T105 Ocultar el código de seguridad al digitar en los formularios de pago individual y agrupado. Conservar el teclado numérico y la validación de tres o cuatro dígitos.
- [X] T106 Mostrar la cabina completa de compra con desplazamiento de página y evitar el espacio bajo la cola cuando crece la lista de pasajeros.

## Dependencias y trabajo en paralelo

- T055 y T056 pueden abrir el rojo en paralelo. T057 y T059 son migraciones ordenadas. T060 habilita
  los borradores que US2 puede sembrar en el adaptador antes de terminar el asistente de US3.
- Las pruebas de contrato y de navegador pueden escribirse en paralelo dentro de cada historia.
  La promoción de una historia a verde depende del servidor y las vistas correspondientes.
- HU-04 puede avanzar después de la lectura de cabina de T069. Coordinar `app.ts`, `main.tsx`,
  la cabina compartida y el código de eventos. La aceptación de HU-04 con una compra real
  depende de HU-02 y HU-03.
- El primer incremento verificable es catálogo, portada y selección de vuelos. La entrega funcional
  completa incluye cabinas, pago agrupado y panel protegido.
