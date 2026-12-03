# Investigación técnica de reservas de vuelos

Decisiones de fase 0 sobre la [especificación](spec.md) y la [constitución v1.1.0](../../../.specify/memory/constitution.md).

## 1. Plataforma, persistencia y pruebas

- **Decisión.** Node.js 24, Express 5 y TypeScript para la API. React, TypeScript y Vite para la interfaz. Usar PostgreSQL 18 y `pg`, con la misma versión mayor de PostgreSQL en local, CI y RDS. Fijar versiones concretas al incorporar las dependencias. Mantener `node:test` y Playwright con Chromium.
- **Justificación.** Los tests actuales importan `.ts` desde `.mjs`. El backend usa TypeScript con sintaxis borrable y extensiones de importación explícitas para conservar ese arranque en Node 24. Se comprueban los tipos por separado con `tsc --noEmit`. `pg` permite reservar un cliente para todas las sentencias de una transacción.
- **Alternativas consideradas.** Un cargador TypeScript adicional para las pruebas o un ORM con unidad de trabajo. La suite y las transacciones del primer incremento pueden usar las capacidades de Node y `pg` directamente.
- **Fuentes.** [TypeScript en Node 24](https://nodejs.org/docs/latest-v24.x/api/typescript.html#type-stripping) · [Express 5](https://expressjs.com/en/guide/migrating-5/#installation) · [Vite](https://vite.dev/guide/) · [Transacciones en `pg`](https://node-postgres.com/features/transactions) · [Versiones de RDS para PostgreSQL](https://docs.aws.amazon.com/AmazonRDS/latest/PostgreSQLReleaseNotes/postgresql-release-calendar.html)

## 2. Orden de llegada e integridad

- **Decisión.** Inscribir los inicios de pago en una cola FIFO en memoria por `(vueloId, asientoId)` en la única instancia. Registrar el turno al identificar el asiento, antes de esperar operaciones asíncronas. Resolver validez, disponibilidad y transiciones mediante una transacción breve con bloqueo de la fila de inventario. Aplicar unicidad en PostgreSQL al bloqueo activo, al asiento de una reserva confirmada y al código de reserva.
- **Justificación.** La cola modela el orden de recepción exigido por HU-02.3. El bloqueo de fila serializa cambios en el mismo inventario y las restricciones protegen los datos persistidos. Cada asiento tiene su propia cola. El observador de pruebas registra la segunda solicitud mientras la primera espera sin abrir una transacción.
- **Alternativas consideradas.** Un bloqueo de fila por sí solo no registra el orden HTTP. Una cola sin restricciones deja la integridad en la memoria del proceso. Un coordinador distribuido agregaría trabajo a un prototipo de una instancia.
- **Fuentes.** [Bloqueos de fila](https://www.postgresql.org/docs/current/explicit-locking.html#LOCKING-ROWS) · [Restricciones](https://www.postgresql.org/docs/current/ddl-constraints.html) · [Índices parciales](https://www.postgresql.org/docs/current/indexes-partial.html)

## 3. Vencimientos y recuperación

- **Decisión.** Persistir concesión, límite absoluto y última edición. Verificar con un reloj inyectable leído tras adquirir el bloqueo de fila. El vencimiento efectivo es el mínimo entre concesión más 10 minutos y última edición más 3 minutos. La igualdad vence. Un temporizador del proceso recupera los próximos plazos de PostgreSQL al iniciar y libera mediante el mismo servicio de dominio, con comprobación de identidad y vigencia del bloqueo.
- **Justificación.** La espera en cola o en PostgreSQL no cuenta como bloqueo concedido. La confirmación y la actividad se evalúan con el tiempo de verificación. Leer el estado efectivo y reconciliar los plazos hace que un temporizador atrasado o un reinicio no extienda el bloqueo.
- **Alternativas consideradas.** `CURRENT_TIMESTAMP` queda fijado al comienzo de la transacción. Un temporizador por sí solo perdería el estado al reiniciar. Un servicio de colas externo agregaría infraestructura al prototipo.
- **Fuentes.** [Funciones de tiempo de PostgreSQL](https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-CURRENT) · [Temporizadores de Node.js](https://nodejs.org/api/timers.html#settimeoutcallback-delay-args)

## 4. Calendario y elegibilidad

- **Decisión.** Persistir salida y llegada como `timestamptz` y la zona IANA en el aeropuerto. Proyectar el reloj del servidor y la salida a la fecha local del origen con `AT TIME ZONE` para validar el filtro. Comparar la salida con el reloj como instantes para listar, consultar y confirmar. Una salida igual al momento actual sigue siendo elegible según FR-011.
- **Justificación.** La zona del origen determina el día y el instante UTC determina si la salida ya pasó. La consulta funciona aunque el navegador o la sesión SQL tengan otra zona. Para los volúmenes de la demo basta comparar fechas proyectadas. El reloj inyectado mantiene vigentes los datos fijos de la suite.
- **Alternativas consideradas.** Usar el día del navegador o un desplazamiento fijo UTC cambia el calendario de búsqueda. Si se necesita un intervalo indexable, se pueden convertir por separado las dos medianoches locales, sin sumar 24 horas al primer instante.
- **Fuentes.** [Tipos de fecha y hora](https://www.postgresql.org/docs/current/datatype-datetime.html#DATATYPE-TIMEZONES) · [Conversión de zona](https://www.postgresql.org/docs/current/functions-datetime.html#FUNCTIONS-DATETIME-ZONECONVERT)

## 5. Sesión del navegador y datos del pago simulado

- **Decisión.** Emitir una cookie de sesión anónima del mismo origen con identificador aleatorio firmado por el servidor. Usar `HttpOnly`, `SameSite=Lax`, ruta `/` y `Secure` bajo HTTPS. Mantener estable el secreto entre reemplazos y guardar el identificador de la sesión titular con el bloqueo. Verificar la titularidad en la lectura y las operaciones de pago. La interfaz conserva la ruta a un bloqueo y vuelve a leerlo al recargar. Las ediciones notifican actividad sin transmitir valores del formulario y la confirmación conserva el indicador `pagoFicticio` de la suite.
- **Justificación.** Las pestañas de una misma sesión comparten la cookie. El identificador de un bloqueo por sí solo no concede permisos. Los datos ficticios quedan transitorios en la interfaz y PostgreSQL conserva la información necesaria para emitir el boleto.
- **Alternativas consideradas.** `sessionStorage` aislaría cada pestaña. Un identificador guardado por JavaScript en `localStorage` expondría la sesión al código de la página. Las cuentas de usuario quedan fuera del alcance de la kata.
- **Fuentes.** [Cookies de sesión y autoridad](https://www.rfc-editor.org/rfc/rfc6265.html#section-8.4) · [Atributo SameSite](https://httpwg.org/http-extensions/draft-ietf-httpbis-rfc6265bis.html#name-the-samesite-attribute) · [HMAC en Node.js](https://nodejs.org/docs/latest-v24.x/api/crypto.html#cryptocreatehmacalgorithm-key-options)

## 6. Eventos y sincronización de vistas

- **Decisión.** Enviar SSE después del commit. Al abrir o reabrir una conexión, leer el estado vigente por HTTP. Usar los eventos como aviso para consultar de nuevo. Mantener una consulta en curso por vista y repetirla si llega otro aviso mientras está pendiente. Al cambiar de vuelo o filtros, descartar las respuestas de la vista anterior. Conservar `asiento.actualizado` y usar el canal de vuelos para los cambios de estado de la búsqueda.
- **Justificación.** El navegador puede recuperar cambios perdidos, incluso tras reemplazar la tarea. La vista de ocupación siempre obtiene los totales del servidor. Repetir o recibir tarde un evento no duplica conteos ni sobrescribe un estado posterior.
- **Alternativas consideradas.** Aplicar diferencias de ocupación en cada cliente, mantener un historial durable de eventos o usar WebSockets. La recuperación por lectura vigente satisface la reconexión definida para el prototipo de una instancia.
- **Fuentes.** [EventSource y reconexión](https://html.spec.whatwg.org/multipage/server-sent-events.html) · [useReducer](https://react.dev/reference/react/useReducer)

## 7. Operación y validación de la demo

- **Decisión.** Una tarea en ECS Fargate sirve React compilado, API y SSE bajo el mismo origen. Mantener el reemplazo que detiene la tarea anterior antes de iniciar otra. Usar comentarios de mantenimiento SSE cada 15 segundos mientras el ALB conserve un límite de inactividad de 60 segundos. Validar con dos sesiones independientes, dos pestañas de la sesión titular, reloj controlado y reemplazo de tarea con inventario persistido. Registrar errores y el resultado de las operaciones en el diagnóstico interno con identificadores de correlación, sin valores de tarjeta ni cookies.
- **Justificación.** Conserva el punto único de recepción y restaura la vista tras una interrupción. Las comprobaciones corresponden a la escala de la kata. Los límites de 3 y 10 minutos se validan con tiempo simulado y la actualización se comprueba sin recargar.
- **Alternativas consideradas.** Despliegue canary o múltiples tareas necesitan coordinación compartida. Un SLA de latencia o volumen exigiría datos de carga que todavía no forman parte de los criterios acordados.
- **Fuentes.** [Despliegue de ECS](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/deployment-type-ecs.html) · [Límite de inactividad del ALB](https://docs.aws.amazon.com/elasticloadbalancing/latest/application/edit-load-balancer-attributes.html#connection-idle-timeout) · [Aislamiento en Playwright](https://playwright.dev/docs/browser-contexts)
