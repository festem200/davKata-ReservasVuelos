# Especificación técnica y plan de desarrollo

- **Rama de trabajo** `feature`
- **Fecha** 2026-12-02
- **Entrada** [Especificación funcional](spec.md)

El diseño de este documento sirve de base. Para implementar la búsqueda nacional, el viaje por
tramos y pasajeros y el panel con credenciales, usar el [plan del nuevo incremento](incrementos/experiencia-nacional/plan.md)
y su [backlog de desarrollo](incrementos/experiencia-nacional/tasks.md).

## Summary

La kata demuestra la búsqueda de vuelos, el bloqueo temporal de un asiento por orden de llegada, la reserva mediante pago simulado y la consulta de ocupación sin recargar. La API usa el monolito modular acordado, con PostgreSQL para el inventario y SSE para comunicar cambios confirmados. La implementación comienza con las dos variantes de HU-02.3 y continúa mediante TDD. [Decisiones de diseño](research.md) · [Matriz de pruebas](plan-tdd.md)

## Technical Context

| Aspecto | Decisión |
| --- | --- |
| Lenguaje y plataforma | Node.js 24, TypeScript y módulos ESM en el backend. React con TypeScript y Vite en el navegador. |
| Dependencias | Express 5, controlador `pg`, TypeScript para comprobación estática y Playwright para Chromium. Fijar versiones y archivo de bloqueo al incorporarlas. |
| Persistencia | PostgreSQL 18 en desarrollo, CI y RDS. Una transacción y una fila de inventario por transición. |
| Pruebas | `node:test` para dominio, reductor y API. Playwright para sesiones independientes y pestañas de la misma sesión. PostgreSQL aislado y reloj inyectado para integrar las pruebas. |
| Despliegue | Una tarea ECS Fargate, Linux y HTTPS a través del ALB. Express sirve la interfaz compilada, la API y SSE bajo el mismo origen. |
| Rendimiento y alcance | Dos sesiones competidoras, actualización de vistas sin recarga y verificación de 3 y 10 minutos con reloj controlado. Las cuatro historias y FR-001 a FR-012 delimitan la entrega. |
| Restricciones | Pago simulado, sesión anónima del navegador, base privada en AWS y una instancia que recibe las solicitudes de inicio de pago. |

## Constitution Check

| Principio | Revisión previa | Revisión del diseño de fase 1 |
| --- | --- | --- |
| SDD y alcance | La especificación activa define FR-001 a FR-012 y las exclusiones. | El modelo y los contratos cubren esas reglas. El pago ficticio emite el boleto dentro de la aplicación. |
| TDD | Las dos variantes de HU-02.3 reproducen la fase roja del mapa pendiente. | La guía empieza con el contrato de lectura y la regla de prioridad, luego verifica las transiciones y la interfaz. |
| Integridad de inventario | La vigencia se revalida al verificar y se exige una sola reserva por asiento. | Cola FIFO, bloqueo de fila, unicidad, plazos persistidos y transacción de confirmación. |
| Estado confirmado en tiempo real | La lista, el mapa y el panel necesitan el estado persistido sin recarga. | SSE posterior al commit y lectura vigente HTTP al conectar o cambiar de alcance. |
| Arquitectura | Monolito modular y una instancia de recepción según la constitución. | Se preservan los módulos de vuelos, reservas y actualizaciones, PostgreSQL y el reductor de React. |
| Validaciones y errores | La especificación fija vigencia, titularidad, fechas de salida y mensajes funcionales. | Los contratos definen respuestas HTTP semánticas y delimitan los datos públicos. |

La revisión previa y la revisión posterior al diseño pasan con la [constitución v1.1.0](../../../.specify/memory/constitution.md). La publicación de la aplicación mantiene el versionamiento y la promoción por digest de la kata. [Diseño de infraestructura](../../iac.md)

## Project Structure

| Artefacto | Uso |
| --- | --- |
| [research.md](research.md) | Decisiones de fase 0 y alternativas. |
| [data-model.md](data-model.md) | Entidades, restricciones y transiciones. |
| [Contrato HTTP y SSE](contracts/http-sse.md) · [Contrato de vistas](contracts/ui.md) | Operaciones, errores, eventos y comportamiento visible. |
| [quickstart.md](quickstart.md) | Comandos actuales, fase roja y verificación de los incrementos. |

El código se distribuye dentro del monorepo existente. `backend/src/` alojará el servidor y los módulos de vuelos, reservas y actualizaciones. `frontend/src/` contendrá las vistas y el reductor de reservas. `backend/test/`, `frontend/test/` y `test/e2e/` conservan sus puntos de entrada. `shared/` queda como espacio para tipos estrictamente compartidos que surjan de los contratos.

## Reglas técnicas

El estado de un asiento se identifica dentro de su vuelo. El servidor debe resolver las solicitudes concurrentes y aceptar como máximo un bloqueo activo o una reserva confirmada para ese asiento, según su estado. Las métricas de ocupación deben corresponder al estado de los asientos del vuelo.

| Estado actual del asiento | Operación | Estado resultante |
| --- | --- | --- |
| Disponible | El cliente selecciona el asiento en el mapa. | Disponible. |
| Disponible | El servidor acepta el inicio del pago. | Bloqueado. |
| Bloqueado | Se alcanzan 10 minutos desde el bloqueo sin confirmar la reserva. | Disponible. |
| Bloqueado | Se cumple el criterio de inactividad sin confirmar la reserva. | Disponible. |
| Bloqueado | Se verifica la confirmación con el bloqueo vigente de la sesión titular y la hora de salida del vuelo aún no ha pasado. | Ocupado. |

El servidor cuenta los 10 minutos desde que acepta el inicio del pago. Cada cambio efectivo de disponibilidad actualiza el mapa de asientos y la vista de ocupación. Los cambios de estado del vuelo actualizan la lista de resultados.

El servidor comprueba la elegibilidad del vuelo al listar, consultar, seleccionar o confirmar una reserva. La fecha de búsqueda se valida respecto al día actual en la zona horaria del aeropuerto de origen. El instante de salida se compara con el momento actual, incluidas las salidas anteriores del mismo día. Una confirmación posterior a la salida se rechaza aunque el bloqueo siga vigente. [Regla de consulta](spec.md#hu-01-buscar-vuelos) · [Regla de confirmación](spec.md#hu-03-confirmar-una-reserva)

## Contrato preliminar del primer incremento

El [contrato de HU-02](contrato-hu-02.md) fija las rutas, las respuestas del inicio de pago y el evento de disponibilidad que usaremos en las pruebas.

| Acción | Comportamiento esperado |
| --- | --- |
| Abrir o recuperar la conexión del mapa. | El cliente obtiene del servidor el estado vigente de los asientos del vuelo y recibe los cambios posteriores. |
| Seleccionar un asiento. | El cliente guarda la selección provisional y el estado compartido del asiento sigue disponible. |
| Iniciar el pago. | Si el asiento está disponible, el servidor registra el bloqueo y devuelve el plazo de vencimiento al comprador. Si ya está bloqueado u ocupado, devuelve el estado vigente para que el cliente pueda elegir otro asiento. |
| Liberar un asiento. | El servidor libera el bloqueo pendiente que haya vencido o cumpla el criterio de inactividad y comunica que el asiento está disponible. |

La comprobación de disponibilidad y el registro del bloqueo deben resolverse como una sola operación. El servidor publica los cambios después de registrarlos y envía a las sesiones del vuelo el identificador del asiento y su nuevo estado. La liberación debe comprobar que corresponde al mismo bloqueo que la originó, de modo que una liberación atrasada conserve cualquier bloqueo posterior.

## Prioridad de solicitudes

El servidor registra el orden de recepción de las solicitudes de **Iniciar pago** que compiten por el mismo asiento del mismo vuelo. Si el asiento está disponible, la primera solicitud válida en ese orden obtiene el bloqueo. Mientras ese bloqueo esté vigente, la respuesta de la solicitud posterior indica que el asiento está bloqueado y permite que el cliente actualice el mapa de inmediato y pida al usuario que elija otro. El servidor también difunde el bloqueo a las demás sesiones en tiempo real.

## Primer incremento

Validar el flujo con un vuelo de prueba en dos sesiones independientes (HU-02).

1. Ambas sesiones seleccionan el mismo asiento y lo siguen viendo disponible.
2. Las dos pulsan **Iniciar pago** por el mismo asiento. Comprobar que continúa al pago la sesión cuya solicitud válida llegó primero al servidor. La otra recibe el aviso, ve el asiento bloqueado y puede elegir otro. Repetir con el orden de recepción invertido y verificar que cambia la sesión que obtiene el bloqueo. En ambos casos queda un solo bloqueo activo y el mapa se actualiza sin recargar la página.
3. Sin confirmación, comprobar por separado la liberación a los 10 minutos desde la concesión y la liberación anticipada a los 3 minutos sin editar el formulario de pago. En ambos casos, las dos sesiones vuelven a ver el asiento disponible y una de ellas puede iniciar un nuevo pago.

### Tareas del primer incremento

- [x] Especificar la lectura del mapa, el inicio de pago y el evento de disponibilidad del primer incremento.
- [x] Escribir la prueba de prioridad por llegada en ambos órdenes y verificar la fase roja.
- [x] Preparar el modelo de un vuelo de prueba y sus asientos, con el estado y el vencimiento de cada bloqueo, e implementar el inicio de pago para hacer pasar la prueba.
- [x] Conectar el mapa a los cambios en tiempo real y comprobar que ambas sesiones ven el bloqueo y la liberación sin recargar.
- [x] Incorporar la liberación por inactividad según FR-006, con el contador de 3 minutos y el límite absoluto de 10 minutos.

## Desarrollo guiado por pruebas

Aplicaremos **TDD** a los criterios de aceptación que salgan de SDD. Para cada comportamiento, escribiremos primero una prueba y comprobaremos que falla por el motivo esperado. Luego implementaremos el cambio mínimo para que pase y refactorizaremos con las pruebas en verde. [Ciclo de TDD](https://martinfowler.com/bliki/TestDrivenDevelopment.html)

El [plan funcional de TDD](plan-tdd.md) relaciona los criterios con sus pruebas y fija el orden del primer incremento.

| Nivel | Primeros casos |
| --- | --- |
| Dominio | Selección provisional, bloqueo vigente y vencimiento a los 10 minutos con un reloj controlado. |
| Integración del backend | Dos solicitudes por un asiento, prioridad por recepción, un solo bloqueo persistido y aviso para la segunda sesión. |
| De extremo a extremo | Dos sesiones de navegador ven el asiento bloquearse y volver a estar disponible sin recargar. |

### Trazabilidad de requisitos y pruebas

| Requisitos | Evidencia en el plan TDD |
| --- | --- |
| FR-001, FR-002 | HU-01.1 verifica filtros y horarios. HU-01.2 verifica el cambio de estado en la lista abierta. |
| FR-003, FR-004, FR-005, FR-006 | HU-02.1 a HU-02.5 cubren selección provisional, difusión, orden de llegada, vencimiento e inactividad. Añadir los casos de edición que reinicia el plazo antes de implementar ese comportamiento. |
| FR-007, FR-008, FR-009 | HU-03.1 a HU-03.3 cubren confirmación, actualización y concurrencia. Añadir las variantes de tarjeta ficticia, el alcance de la confirmación dentro de la aplicación y los rechazos por salida o vencimiento verificado. |
| FR-010 | HU-04.1 a HU-04.4 cubren conteos, transiciones y actualización. Añadir reconexión y cambio de vuelo al conectar el panel. |
| FR-011 | Completar los casos de búsqueda y selección con cambio de día en el origen, salida pasada y enlace directo. |
| FR-012 | Cubrir recarga, otra pestaña de la misma sesión y rechazo de una sesión distinta. |

## Decisiones de diseño

- **Sesión.** Cookie de mismo origen, con lectura del bloqueo titular al reabrir la vista de pago. La edición notifica actividad sin incluir los valores de la tarjeta. [Contrato de pago](contracts/http-sse.md#bloqueo-continuación-y-confirmación)
- **Concurrencia y reloj.** Inscripción FIFO por asiento antes de la espera. Una transacción toma la fila de ese asiento para verificar con el reloj actual y registrar el nuevo estado. El programador recupera los plazos persistidos al reiniciar. [Vigencia y transiciones](data-model.md#fechas-y-vigencia)
- **Fechas.** Instantes en UTC y zona IANA del aeropuerto de origen. El día local se evalúa en el origen y la comparación temporal en instantes. [Decisión sobre calendario](research.md#4-calendario-y-elegibilidad)
- **Reconexión.** Suscripción activa seguida de lectura HTTP vigente. Repetir la lectura cuando entre una señal mientras está pendiente. [Sincronización de vistas](contracts/ui.md#sincronización-de-las-vistas)

## Decisiones de diseño pendientes

La salida a AWS requiere definir la cuenta, la región, el dominio y el primer ambiente habilitado. El diseño de aplicación y la primera prueba TDD pueden avanzar con PostgreSQL local. Las decisiones de promoción y aprovisionamiento se mantienen en el plan de [infraestructura](../../iac.md#decisiones-pendientes).

## Orden de desarrollo y verificación

- [x] Documentar la selección provisional, el bloqueo al iniciar el pago y las condiciones de liberación.
- [x] Redactar el contrato preliminar del mapa, el inicio de pago y la liberación de asientos.
- [x] Documentar el frontend, la arquitectura base y el ciclo de TDD.
- [x] Documentar los contratos de diseño y la guía de validación local de los incrementos.
- [x] Implementar el mapa, el bloqueo al iniciar el pago y la liberación por vencimiento o inactividad. Probar con dos sesiones que intentan iniciar el pago del mismo asiento (HU-02).
- [x] Implementar la confirmación con pago ficticio. Verificar el código de reserva y comprobar que no se crean reservas duplicadas para el mismo asiento (HU-03).
- [x] Implementar la búsqueda y comprobar los cambios de estado del vuelo con la lista abierta (HU-01).
- [x] Implementar la vista de ocupación y comprobar los tres cambios de estado con dos sesiones abiertas (HU-04).
- [x] Verificar la instalación y ejecución local, completar la documentación obligatoria y revisar la lista de entrega de la sección 7 del enunciado.
- [ ] Publicar la demo completa en AWS y comprobar con dos sesiones el bloqueo, la actualización SSE y la reconexión durante un reemplazo de la tarea. [Diseño y verificación del despliegue](../../aws.md#verificación-en-aws)
