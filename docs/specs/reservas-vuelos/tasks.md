# Tareas de implementación de reservas de vuelos

**Documentos de entrada** [Plan](plan.md) · [Especificación](spec.md) · [Investigación](research.md) · [Modelo de datos](data-model.md) · [HTTP y SSE](contracts/http-sse.md) · [Vistas](contracts/ui.md) · [Guía TDD](quickstart.md)

## Formato y forma de trabajo

- `[P]` identifica trabajo en archivos distintos que puede comenzar con sus prerrequisitos completos. `[US1]` a `[US4]` identifican la historia dentro de su fase.
- Seguir el ciclo rojo, verde y refactorización. Reutilizar las pruebas existentes y ampliarlas para los criterios aún sin cobertura. Registrar el fallo esperado antes de implementar el comportamiento correspondiente.
- Los archivos de código en las tareas indican dónde se implementará cada cambio. Las rutas son relativas a la raíz del repositorio. `spec.md` delimita el comportamiento. [Constitución y flujo](../../../.specify/memory/constitution.md)

## Fase 1. Preparación del proyecto

- [X] T001 Reproducir las dos variantes de HU-02.3 con el comando focalizado de `docs/specs/reservas-vuelos/quickstart.md` y confirmar que `backend/test/reservas-api.test.mjs` se detiene en la lectura del mapa con `501`.
- [X] T002 Fijar Express 5, `pg`, React, React DOM, TypeScript, Vite y sus tipos compatibles con Node.js 24 en `package.json` y `package-lock.json`. Configurar ESM y comprobación de tipos en `backend/tsconfig.json`, `frontend/tsconfig.json` y `frontend/vite.config.ts` conservando los comandos de pruebas actuales.

## Fase 2. Fundamentos compartidos

- [X] T003 Escribir en `backend/test/persistencia.test.mjs` comprobaciones de migración para claves, referencias, tipos, estados y unicidad del inventario y las reservas. Usar una conexión directa a PostgreSQL aislado para comprobar el estado inicial sin esquema antes de T005 a T007.
- [X] T004 [P] Escribir en `backend/test/sesion.test.mjs` pruebas rojas de emisión y verificación de la cookie firmada, conservación de identidad y rechazo de credenciales inválidas, según [el contrato](contracts/http-sse.md#bloqueo-continuación-y-confirmación).
- [X] T005 Preparar la conexión y el uso de un solo cliente por transacción en `backend/src/infra/postgres.ts`. Agregar la ejecución de migraciones ordenadas en `backend/src/infra/migraciones.ts`, con liberación del cliente al terminar.
- [X] T006 Crear el inventario compartido en `backend/db/migrations/001_inventario.sql` según [data-model.md](data-model.md#entidades-y-relaciones) para `Aeropuerto.codigo`, `Aeropuerto.zonaHoraria`, `Vuelo.vueloId`, `Vuelo.origen`, `Vuelo.destino`, `Vuelo.salida`, `Vuelo.llegada`, `Vuelo.montoTarifa`, `Vuelo.moneda`, `Vuelo.estado`, `Asiento de vuelo.vueloId` y `Asiento de vuelo.asientoId`.
- [X] T007 Crear las tablas de bloqueo y reserva y sus restricciones en `backend/db/migrations/002_bloqueos_reservas.sql` según [data-model.md](data-model.md#entidades-y-relaciones) para `Bloqueo.bloqueoId`, `Bloqueo.vueloId`, `Bloqueo.asientoId`, `Bloqueo.sesionTitularId`, `Bloqueo.concedidoEn`, `Bloqueo.venceEn`, `Bloqueo.ultimaEdicionEn`, `Bloqueo.venceInactividadEn`, `Bloqueo.estado`, `Bloqueo.finalizadoEn`, `Reserva.codigoReserva`, `Reserva.bloqueoId`, `Reserva.vueloId`, `Reserva.asientoId` y `Reserva.confirmadaEn`. Pasar T003.
- [X] T008 [P] Implementar la cookie de sesión del navegador y el control de origen de las escrituras en `backend/src/http/sesion.ts`, según [el contrato HTTP](contracts/http-sse.md#bloqueo-continuación-y-confirmación). Pasar T004. Esta tarea puede avanzar con las migraciones una vez completa T004.
- [X] T009 Componer la aplicación Express con el reloj inyectable en `backend/src/app.ts` y `backend/src/infra/reloj.ts`. Centralizar validación y manejo de errores públicos en `backend/src/http/errores.ts` con los códigos y campos acordados en [el contrato](contracts/http-sse.md#respuestas-de-error).
- [X] T010 Conectar `crearEntornoDePruebas` a la aplicación, el reloj, la cookie y PostgreSQL mediante `TEST_DATABASE_URL` en `backend/test/adaptador.ts`. Sembrar datos por escenario y liberar recursos al finalizar según [el contrato del adaptador](test-entorno.md). Incorporar los controles de cada historia al desarrollar su servicio.
- [X] T011 [P] Preparar la entrada del navegador en `frontend/index.html` y `frontend/src/main.tsx`, según el [plan](plan.md#project-structure). Completar las rutas de cada vista en la fase correspondiente.

## Fase 3. US1 · HU-02 Seleccionar y bloquear un asiento (P1, MVP)

**Objetivo.** Mostrar el inventario, seleccionar de forma provisional y conceder, reflejar y liberar el bloqueo con el orden y los plazos definidos en FR-003, FR-004, FR-005 y FR-006.

**Prueba independiente.** Usar `V001` y `12A` con dos sesiones. Invertir el orden de llegada y comprobar un ganador por intento. Probar la liberación a los 10 minutos y el plazo de inactividad, con y sin una edición.

### Pruebas primero

- [X] T012 [US1] Ejecutar en rojo los casos existentes de `GET /api/vuelos/{vueloId}/asientos` y `POST /api/vuelos/{vueloId}/asientos/{asientoId}/bloqueos` en `backend/test/reservas-api.test.mjs`. Registrar el fallo de lectura inicial y, al corregir esa lectura, el fallo pendiente de las dos variantes HU-02.3.
- [X] T013 [P] [US1] Escribir pruebas de contrato para `POST /api/bloqueos/{bloqueoId}/actividad` en `backend/test/bloqueos-actividad.test.mjs`. Cubrir edición titular, reinicio de inactividad, límite absoluto, bloqueo vencido, temporizador atrasado y recuperación de plazos al reiniciar. Verificar el rojo antes de T018 y T019.
- [X] T014 [P] [US1] Ejecutar las pruebas del reductor y los casos HU-02.1, HU-02.2, HU-02.4 y HU-02.5 en `frontend/test/estado-mapa.test.mjs` y `test/e2e/reservas.spec.mjs`. Verificar el contrato del SSE de vuelo junto con los casos existentes en `backend/test/reservas-api.test.mjs` después de T012, sin editar ese archivo en paralelo.

### Implementación y comprobación

- [X] T015 [US1] Hacer pasar primero la lectura del mapa implementando `GET /api/vuelos/{vueloId}/asientos` en `backend/src/vuelos/rutas.ts`, con la lectura consistente en `backend/src/vuelos/inventario.ts` y la elegibilidad temporal compartida en `backend/src/vuelos/elegibilidad.ts`.
- [X] T016 [US1] Implementar la cola FIFO por vuelo y asiento en `backend/src/reservas/cola.ts`. Registrar el turno antes de la espera y permitir que `alRegistrarInicioDePago` observe la segunda solicitud mientras la primera está pausada, antes de abrir la transacción.
- [X] T017 [US1] Conceder el bloqueo en la transacción de `backend/src/reservas/servicio.ts` y exponer el `POST` en `backend/src/reservas/rutas.ts`. Reconciliar el bloqueo previo, leer el reloj tras adquirir la fila y conservar `201`, `409 ASIENTO_NO_DISPONIBLE` y el vencimiento desde la concesión acordados en [HU-02](contrato-hu-02.md). Modelar la concesión según [data-model.md](data-model.md#fechas-y-vigencia) para `Bloqueo.concedidoEn`, `Bloqueo.venceEn` y `Bloqueo.sesionTitularId`.
- [X] T018 [US1] Implementar la liberación por identificador y el programador que recarga plazos al iniciar en `backend/src/reservas/vencimiento.ts` y `backend/src/reservas/expiraciones.ts`. Conectar `procesarVencimientos()` en `backend/test/adaptador.ts` según [data-model.md](data-model.md#transiciones-del-inventario) para `Bloqueo.venceEn`, `Bloqueo.venceInactividadEn`, `Bloqueo.estado` y `Bloqueo.finalizadoEn`.
- [X] T019 [US1] Implementar el registro de ediciones en `backend/src/reservas/actividad.ts` y la ruta de actividad en `backend/src/reservas/rutas.ts`. Verificar titularidad y vigencia sin recibir valores del formulario según [data-model.md](data-model.md#fechas-y-vigencia) para `Bloqueo.ultimaEdicionEn` y `Bloqueo.venceInactividadEn`. Pasar T013.
- [X] T020 [US1] Publicar `asiento.actualizado` después de confirmar cada transición y exponer el canal del vuelo en `backend/src/actualizaciones/canal.ts` y `backend/src/actualizaciones/rutas.ts`, según [el contrato SSE](contracts/http-sse.md#eventos-y-reconexión).
- [X] T021 [P] [US1] Implementar el reductor puro y sus transiciones en `frontend/src/reservas/estado-mapa.ts`. Pasar `frontend/test/estado-mapa.test.mjs` después del rojo de T014. El reductor se puede desarrollar con los datos de prueba sin esperar rutas nuevas del servidor.
- [X] T022 [US1] Implementar la sincronización HTTP y SSE en `frontend/src/actualizaciones/estado-en-vivo.ts`, con lectura al abrir o reconectar, consulta pendiente y descarte al cambiar de alcance.
- [X] T023 [US1] Conectar la vista `/vuelos/:vueloId` en `frontend/src/reservas/mapa.tsx` y `frontend/src/main.tsx` con la lectura, selección provisional, inicio de pago, recuperación de estado y mensajes de conflicto del [contrato de vistas](contracts/ui.md#búsqueda-y-mapa).
- [X] T024 [US1] Cerrar el MVP ejecutando los casos HU-02 de `backend/test/reservas-api.test.mjs`, `backend/test/vencimiento.test.mjs`, `frontend/test/estado-mapa.test.mjs` y `test/e2e/reservas.spec.mjs`. Verificar los dos órdenes, los plazos y el mapa sin recarga. Refactorizar con los casos en verde y registrar el resultado en `docs/bitacora.md`.

## Fase 4. US2 · HU-03 Confirmar una reserva (P2)

**Objetivo.** Permitir retomar el pago en la sesión titular y confirmar una sola reserva con tarjeta ficticia (FR-007, FR-008, FR-009 y FR-012).

**Prueba independiente.** Preparar un bloqueo vigente y abrir el pago desde dos pestañas de la misma sesión. Probar una sesión ajena y confirmar con datos ficticios. Repetir con la salida pasada, el plazo cumplido y dos confirmaciones simultáneas.

### Pruebas primero

- [X] T025 [US2] Escribir en `backend/test/confirmacion.test.mjs` pruebas rojas de los contratos `GET /api/bloqueos/{bloqueoId}` y `POST /api/bloqueos/{bloqueoId}/confirmacion` para titular, otra sesión, salida pasada y verificación después de vencer. Reusar los casos HU-03.1 y HU-03.3 de `backend/test/reservas-api.test.mjs` para código y unicidad.
- [X] T026 [P] [US2] Ampliar en `test/e2e/reservas.spec.mjs` los casos rojos de pago ficticio de crédito y débito, recarga y pestañas, boleto en la aplicación y datos que se envían. Reusar HU-03.2 para observar el asiento ocupado en la otra sesión.

### Implementación y comprobación

- [X] T027 [US2] Implementar la lectura de titular y la confirmación atómica en `backend/src/reservas/pago.ts`, verificando salida y vigencia con el reloj tomado tras bloquear la fila. Crear la reserva y consumir el bloqueo en la misma transacción según [data-model.md](data-model.md#transiciones-del-inventario) para `Bloqueo.sesionTitularId`, `Bloqueo.estado`, `Bloqueo.finalizadoEn`, `Reserva.codigoReserva`, `Reserva.bloqueoId` y `Reserva.confirmadaEn`. Publicar ocupación después del commit.
- [X] T028 [US2] Exponer las operaciones de continuación y confirmación en `backend/src/reservas/rutas.ts`. Aplicar la respuesta privada de titularidad, la forma de `pagoFicticio`, el retorno de `codigoReserva` y los rechazos previstos en [el contrato HTTP](contracts/http-sse.md#bloqueo-continuación-y-confirmación). Pasar T025.
- [X] T029 [US2] Implementar `frontend/src/reservas/pago.tsx` y la vista de boleto en `frontend/src/reservas/boleto.tsx`. Mantener los valores de tarjeta en la vista, coordinar los avisos de edición y enviar solo el indicador de pago ficticio.
- [X] T030 [US2] Enlazar `/pago/:bloqueoId` desde el mapa en `frontend/src/main.tsx` y `frontend/src/reservas/mapa.tsx`. Rehidratar el bloqueo con su plazo original y aplicar las orientaciones de salida, vencimiento y sesión ajena del [contrato de vistas](contracts/ui.md#pago-simulado-y-boleto).
- [X] T031 [US2] Ejecutar T025 y T026 en verde, refactorizar y verificar una reserva por asiento, aviso al observador y cero envíos externos en `backend/test/confirmacion.test.mjs` y `test/e2e/reservas.spec.mjs`. Registrar el resultado en `docs/bitacora.md`.

## Fase 5. US3 · HU-01 Buscar vuelos (P3)

**Objetivo.** Buscar por origen, destino y fecha local del origen y reflejar el estado del resultado sin recarga (FR-001, FR-002 y la parte de búsqueda de FR-011).

**Prueba independiente.** Sembrar vuelos con resultados coincidentes y no coincidentes. Probar el día actual del origen, una fecha pasada y una salida que pase con la lista abierta. Cambiar los estados de un vuelo consultable.

### Pruebas primero

- [X] T032 [US3] Escribir en `backend/test/vuelos-api.test.mjs` pruebas rojas para `GET /api/vuelos` y `GET /api/vuelos/eventos`, con filtros, zona de origen, salidas de hoy y `vuelo.actualizado`. Reusar HU-01.1 en `backend/test/reservas-api.test.mjs` para preservar los campos de horario y tarifa.
- [X] T033 [P] [US3] Ejecutar HU-01.2 y agregar a `test/e2e/reservas.spec.mjs` los casos rojos de fecha pasada y selección de un resultado cuya salida pasó después de mostrarse.

### Implementación y comprobación

- [X] T034 [US3] Implementar la consulta y el calendario de búsqueda en `backend/src/vuelos/busqueda.ts` y `backend/src/vuelos/rutas.ts`, reusando la elegibilidad compartida. Apoyarse en [data-model.md](data-model.md#fechas-y-vigencia) para `Aeropuerto.zonaHoraria`, `Vuelo.origen`, `Vuelo.destino`, `Vuelo.salida`, `Vuelo.llegada`, `Vuelo.montoTarifa`, `Vuelo.moneda` y `Vuelo.estado`.
- [X] T035 [US3] Agregar el canal general de vuelos a `backend/src/actualizaciones/rutas.ts` y conectar `cambiarEstadoVuelo` en `backend/test/adaptador.ts` por la misma vía de persistencia y emisión, con las rutas literales antes de las parametrizadas según [el contrato SSE](contracts/http-sse.md#eventos-y-reconexión).
- [X] T036 [US3] Implementar el formulario y la lista en `frontend/src/vuelos/busqueda.tsx` y conectar `/` en `frontend/src/main.tsx`. Aplicar fecha de origen, aviso por salida pasada y actualización SSE con filtros vigentes.
- [X] T037 [US3] Ejecutar T032, T033 y HU-01.1 en verde, refactorizar y registrar los resultados de filtros, fechas y actualización de `retrasado`, `cancelado` y `agotado` en `docs/bitacora.md`.

## Fase 6. US4 · HU-04 Consultar la ocupación del vuelo (P4)

**Objetivo.** Mostrar los tres totales del vuelo consultable y actualizarlos al conectarse, reconectarse o cambiar de vuelo (FR-010 y la parte del panel de FR-011).

**Prueba independiente.** Partir de un vuelo con totales conocidos, bloquear, liberar y reservar un asiento. Cortar la conexión, cambiar el inventario e iniciar otra conexión. Abrir también el enlace de un vuelo que ya salió.

### Pruebas primero

- [X] T038 [US4] Escribir en `backend/test/ocupacion-api.test.mjs` pruebas rojas para `GET /api/vuelos/consultables` y `GET /api/vuelos/{vueloId}/ocupacion`, con salida pasada, forma exacta del objeto y lectura consistente. Reusar HU-04.1 a HU-04.3 de `backend/test/reservas-api.test.mjs` para las tres transiciones.
- [X] T039 [P] [US4] Ejecutar HU-04.4 y agregar en `test/e2e/reservas.spec.mjs` los casos rojos de reconexión con un cambio durante el corte, cambio de vuelo y acceso directo a un vuelo que ya salió.

### Implementación y comprobación

- [X] T040 [US4] Implementar lista y agregación en `backend/src/vuelos/ocupacion.ts` y exponer las dos lecturas en `backend/src/vuelos/rutas.ts`. Reusar la elegibilidad, el reloj y la regla de estado de [data-model.md](data-model.md#transiciones-del-inventario) para `Asiento de vuelo.vueloId`, `Bloqueo.venceEn`, `Bloqueo.venceInactividadEn` y `Reserva.asientoId`.
- [X] T041 [US4] Implementar `/vuelos/:vueloId/ocupacion` en `frontend/src/vuelos/ocupacion.tsx` y `frontend/src/main.tsx`. Reusar el canal del vuelo y la sincronización al reconectar para sustituir los totales por los devueltos por el servidor.
- [X] T042 [US4] Pasar T038, T039 y HU-04.1 a HU-04.3, refactorizar y registrar la recuperación y los totales exactos en `docs/bitacora.md`.

## Fase 7. Pulido y validación transversal

- [X] T043 Incorporar el arranque y la compilación de la demo descritos en `docs/specs/reservas-vuelos/quickstart.md` mediante `package.json`, `backend/src/servidor.ts` y `frontend/vite.config.ts`. Servir la interfaz compilada, la API y SSE bajo el mismo origen.
- [X] T044 [P] Revisar en `backend/src/http/errores.ts` y `frontend/src/reservas/pago.tsx` los códigos públicos, los textos aptos para el usuario y el alcance de los datos ficticios. Verificar la cobertura correspondiente en `backend/test/confirmacion.test.mjs` y `test/e2e/reservas.spec.mjs`.
- [X] T045 Ejecutar comprobación de tipos, `npm test`, `npm run test:e2e` y el recorrido local completo de `docs/specs/reservas-vuelos/quickstart.md`. Actualizar los comandos comprobados en `README.md` y registrar la evidencia en `docs/bitacora.md`.
- [X] T046 Preparar evidencia de la demo y verificar sesión, reconexión y persistencia.

## Dependencias y orden de ejecución

```text
Preparación → Fundamentos → US1 → US2
                          └→ US3
                    US1 + US2 + US3 → US4 → Validación transversal
```

- **US1** necesita los fundamentos de base, sesión y adaptador. Su recorrido de prueba usa un vuelo sembrado y no depende de la búsqueda ni del pago completo.
- **US2** usa la sesión, los plazos y el bloqueo de US1. El caso individual parte de un bloqueo vigente preparado.
- **US3** puede validar el filtrado después de los fundamentos con sus propios datos. Para integrar la apertura del mapa y los eventos reusa los componentes de US1. Al editar `backend/src/vuelos/rutas.ts`, `backend/src/actualizaciones/rutas.ts`, `frontend/src/main.tsx` o `test/e2e/reservas.spec.mjs`, coordinar el orden con las tareas que usan esos archivos.
- **US4** reusa los cambios de US1 y US2 y la elegibilidad de US3. Puede probar sus totales en un vuelo sembrado y verifica el recorrido completo una vez integradas las transiciones.

### Trabajo en paralelo por historia

| Historia | Ejemplo de paralelismo | Punto de integración |
| --- | --- | --- |
| US1 | T013 y las pruebas de reductor y navegador de T014 editan archivos separados tras T012. T021 puede avanzar con los datos del reductor. | Integrar el mapa en T023 después del endpoint, SSE y sincronización de vistas. |
| US2 | T025 y T026 escriben las pruebas del servidor y de Chromium en archivos distintos. | T030 conecta el recorrido después de T028 y T029. |
| US3 | T032 y T033 preparan en paralelo los contratos del servidor y las pruebas de búsqueda en Chromium. | T036 integra la consulta y el canal general después de T034 y T035. |
| US4 | T038 y T039 preparan las lecturas de API y el escenario de reconexión por separado. | T041 usa las lecturas de T040 y T042 verifica los tres estados. |

## Estrategia de implementación

1. Completar la preparación y los fundamentos. Usar HU-02.3 como primer caso funcional. Pasar la lectura que actualmente devuelve `501` y luego las dos variantes de orden.
2. Completar US1 como MVP y verificarlo con dos sesiones. Mantener el ciclo rojo, verde y refactorización para cada comportamiento antes de pasar al siguiente.
3. Incorporar US2, US3 y US4 como incrementos verificables. Validar cada historia de forma aislada y repetir las pruebas afectadas cuando se integren las vistas y los eventos.
4. Cerrar la demo con la guía de inicio, la evidencia de la suite completa y la trazabilidad prevista para el ambiente de despliegue.

## Phase 8: Convergence

- [X] T047 CRITICAL (F1) Tomar el reloj de confirmación en `backend/src/reservas/pago.ts` después de adquirir la fila y terminar la lectura del bloqueo titular. Agregar regresiones en `backend/test/confirmacion.test.mjs` que avancen el reloj durante esa lectura y comprueben `409` y cero reservas si se cumple un plazo de bloqueo o pasa la salida. Constitución III, FR-007, SC-003 y T027 (contradicts).
- [X] T048 CRITICAL (F2) Conservar el campo indicado por `ENTRADA_INVALIDA` desde `frontend/src/api.ts` y `frontend/src/actualizaciones/estado-en-vivo.ts` hasta el formulario de `frontend/src/vuelos/busqueda.tsx`. Señalar el campo con un mensaje de corrección y comprobar en Chromium que un aeropuerto de origen desconocido identifica «Origen». Constitución VI, contrato de errores y T044 (contradicts).
- [X] T049 (F3) Mostrar en `frontend/src/reservas/mapa.tsx` el aviso para elegir otro asiento cuando el reductor invalide una selección porque otra sesión la bloqueó u ocupó. Agregar un caso de Chromium con dos sesiones que compruebe el aviso, el estado vigente y la posibilidad de elegir otro asiento sin recargar. FR-004, caso límite de HU-02 y T023 (partial).
- [X] T050 (F4) Conectar en el arranque normal de la demo una vía documentada para cambiar un vuelo a retrasado, cancelado y agotado, reutilizando el servicio de `backend/src/vuelos/busqueda.ts` y la publicación SSE posterior al commit. Verificar con `npm start` que los tres cambios se reflejan con la búsqueda abierta. FR-002, SC-001 y reglas técnicas del plan (partial).
- [X] T051 (F5) Incorporar a `test/e2e/reservas.spec.mjs` una búsqueda con Chromium en una zona cuyo día difiera del origen. Comprobar que se rechaza el día anterior en el origen y se devuelve una salida elegible de su día actual. FR-011, SC-001 y trazabilidad del plan (partial).
- [X] T052 (F6) Automatizar en `test/e2e/reservas.spec.mjs` la liberación en dos sesiones con el umbral de inactividad de tres minutos. Comprobar por separado la liberación tras tres minutos sin editar y, con ediciones del formulario a intervalos menores, la liberación al cumplirse diez minutos. Verificar que ambos mapas se actualizan sin recargar. FR-005, FR-006, SC-002 y T024 (partial).
- [X] T053 (F7) Configurar la validación continua con Node.js 24, PostgreSQL 18 y Chromium. Ejecutar la comprobación de tipos, la suite de Node y la de navegador en las pull requests a `integration`. Contexto técnico del plan (missing).
- [ ] T054 (F8) Publicar la candidata aprobada en el ambiente de AWS cuando estén acordados cuenta, región, dominio y aprovisionamiento. Registrar el digest de ECR y la revisión de ECS. Verificar por HTTPS en dos sesiones el bloqueo, la persistencia en RDS, la continuidad de la sesión y la reconexión SSE tras reemplazar la tarea. Despliegue y orden de verificación del plan, con la evidencia preparatoria de T046 (missing).

El ambiente desplegado vigente usa GKE, Artifact Registry y PostgreSQL en GCP. T118 verifica en ese ambiente la continuidad por HTTPS que describe T054.

## Phase 9: Convergence

- [X] T107 CRITICAL (F1) Revalidar estado y hora del vuelo al iniciar, reanudar y confirmar el pago individual en `backend/src/reservas/servicio.ts` y `backend/src/reservas/pago.ts`. Añadir pruebas de cancelación y agotamiento después de obtener el bloqueo, con rechazo y cero reservas nuevas, según FR-007, reglas técnicas del plan y Constitución III (contradicts).
- [X] T108 CRITICAL (F2) Conservar los campos de error en `frontend/src/actualizaciones/estado-en-vivo.ts` y presentar la corrección junto al control en `frontend/src/vuelos/busqueda.tsx` y `frontend/src/vuelos/portada.tsx`. Verificar origen, destino y fecha rechazados, y distinguir una elección de ida o regreso que perdió elegibilidad, según FR-011, FR-013, FR-014, T048 y Constitución VI (contradicts).
- [X] T109 CRITICAL (F3) Implementar la identificación SemVer de la publicación con `-alpha.N` en integration, `-rc.N` en laboratory y una versión estable nueva en main. Registrar etiqueta, rama, commit y evidencia de pruebas en los flujos de publicación, según Constitución, Versionamiento y promoción entre ramas, y plan, Constitution Check (contradicts).
- [X] T110 CRITICAL (F4) Publicar y registrar el digest de la imagen validada en laboratory y desplegar ese mismo digest desde `.github/workflows/deploy-production.yml`. Verificar la igualdad entre la imagen candidata y la desplegada, según Constitución, Versionamiento y promoción entre ramas, y plan, Constitution Check (contradicts).
- [X] T111 (F5) Mostrar en `frontend/src/reservas/mapa.tsx` un aviso al perder por SSE la plaza seleccionada y permitir elegir otra. Verificar con dos sesiones las transiciones de bloqueo y ocupación y el cambio de selección sin recargar, según FR-004, HU-02, Casos límite y T049 (partial).
- [X] T112 (F6) Permitir retomar la elección de plazas tras vencer el bloqueo agrupado cuando los tramos siguen habilitados, conservando los datos compatibles del viaje. Distinguir el vencimiento de un vuelo que dejó de ser elegible en `frontend/src/reservas/pago-viaje.tsx` y `frontend/src/reservas/itinerario.tsx`. Verificar el regreso a la cabina y que el intento vencido deja cero reservas nuevas, según HU-03, FR-017 y FR-019 (partial).
- [X] T113 (F7) Documentar y conectar en la demo una forma de ensayar retraso, cancelación y agotamiento con el servidor arrancado normalmente, reutilizando `servicioEstadoVuelo` y SSE posterior a la persistencia. Comprobar los tres cambios con la búsqueda abierta, según FR-002, SC-001 y T050 (partial).
- [X] T114 (F8) Ejecutar Node.js 24, PostgreSQL 18, comprobación de tipos, suite de Node y Chromium en PR a integration mediante `.github/workflows/`, reusando los pasos de validación del despliegue, según plan, Technical Context, y T053 (missing).
- [X] T115 (F9) Cubrir en Chromium una búsqueda cuando el día del navegador difiere del día en el aeropuerto de origen y una selección de vuelo del 31 de diciembre en el calendario de demo. Verificar el rechazo del día anterior en origen y la exclusión de salidas pasadas del mismo día, según SC-001, SC-010, FR-011 y T051 (partial).
- [X] T116 (F10) Probar en dos sesiones de Chromium la liberación a tres minutos sin edición y al límite de diez minutos con ediciones de pago a intervalos menores. Comprobar ambos mapas sin recargar y conservar el reloj controlado, según FR-005, FR-006, SC-002, T024 y T052 (partial).
- [X] T117 (F11) Registrar en `backend/src/vuelos/catalogo-demo.json` y los datos de prueba el período verificado del tráfico histórico usado para seleccionar las rutas. Hacer que la recarga actualice la procedencia de las rutas existentes sin duplicar inventario, con prueba de persistencia, según FR-015 y Constitución VII (partial).
- [ ] T118 (F12) Conciliar la evidencia de despliegue de T054 con el ambiente vigente y verificar por HTTPS, en dos sesiones, que sobreviven el bloqueo, la sesión y la reconexión SSE al reemplazar la instancia. Registrar la evidencia del entorno desplegado, según plan, orden de desarrollo y verificación, T046 y T054 (partial).

La publicación de `v0.1.0` validó el digest de laboratorio y el rollout de GKE. En T118 las dos sesiones reconectaron por SSE, pero la lectura del bloqueo devolvió HTTP 409 tras el reemplazo. La comprobación de persistencia continúa abierta. [Bitácora](../../bitacora.md#3-de-diciembre-de-2026--publicación-y-verificación-en-gke)
