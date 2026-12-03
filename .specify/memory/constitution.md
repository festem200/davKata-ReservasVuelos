# davKata-ReservasVuelos Constitution

## Core Principles

### I. Especificar antes de implementar

Cada incremento debe tener en `docs/` una historia o alcance, criterios de aceptación observables,
decisiones de arquitectura aplicables y un contrato que cubra las interfaces afectadas. Los cambios
en un contrato se acuerdan entre quienes trabajan en backend, frontend e integración antes de que
las partes dependan de ellos. La especificación funcional mantiene el alcance de las cuatro
historias de la kata. [Especificación funcional](../../docs/specs/reservas-vuelos/spec.md)

### II. Desarrollar con pruebas primero

Cada comportamiento empieza con una prueba vinculada al criterio de aceptación. Se ejecuta primero
para comprobar que falla por el comportamiento pendiente, se implementa el cambio mínimo para que
pase y se refactoriza con las pruebas en verde. La revisión debe distinguir el fallo esperado de un
problema del entorno y registrar el resultado de las pruebas pertinentes. [Plan TDD](../../docs/specs/reservas-vuelos/plan-tdd.md)

### III. Conservar la integridad del inventario

- El servidor determina la disponibilidad por vuelo y asiento. La selección en el cliente es
  provisional. El asiento solo se bloquea cuando el servidor acepta el inicio del pago.
- Entre solicitudes que compiten por un asiento disponible, la primera válida en el orden de
  recepción del servidor obtiene el bloqueo. El servidor comprueba la disponibilidad y registra
  el bloqueo en una operación atómica en PostgreSQL.
- El bloqueo dura como máximo diez minutos desde que se concede. Si la reserva sigue pendiente,
  el vencimiento o el criterio de inactividad libera el bloqueo vigente. Cada liberación debe
  comprobar el identificador del bloqueo que le dio origen.
- La confirmación usa datos de pago ficticios y requiere un bloqueo vigente del solicitante.
  La reserva y el estado ocupado se registran en una sola transacción. Se admite como máximo una
  reserva confirmada para el asiento del vuelo y cada reserva recibe un código único.

[Reglas técnicas](../../docs/specs/reservas-vuelos/plan.md#reglas-técnicas) ·
[Contrato de HU-02](../../docs/specs/reservas-vuelos/contrato-hu-02.md)

### IV. Reflejar el estado confirmado en tiempo real

El cliente obtiene el estado inicial y envía las operaciones por HTTP. El servidor publica por
SSE los cambios confirmados después de persistirlos. El mapa, la lista de vuelos y el panel de
ocupación aplican los cambios correspondientes sin recarga manual. Al reconectar, el cliente
recupera el estado vigente y reanuda la recepción de eventos. Los totales de ocupación corresponden
a los estados persistidos de los asientos del vuelo. [Arquitectura](../../docs/architecture.md#concurrencia-y-estado-en-tiempo-real)

### V. Mantener el monolito modular y las reglas comprobables

El backend usa Node.js, Express y TypeScript en un monolito modular con responsabilidades para
vuelos, reservas y actualizaciones. Las reglas de reservas se prueban aisladas de HTTP, PostgreSQL
y SSE. El frontend usa React, TypeScript y Vite, con transiciones explícitas para el mapa de
asientos. El prototipo opera con una sola instancia de la API para registrar el orden de recepción.
Un diseño con varias instancias debe resolver la coordinación compartida antes de adoptarse.
[Decisiones de arquitectura](../../docs/architecture.md#arquitectura-del-prototipo)

## Restricciones de la kata

- Los contratos deben definir la titularidad del bloqueo, el umbral y las acciones de inactividad,
  y los detalles de reconexión antes de implementar los comportamientos que dependen de ellos.
  Los umbrales simulados sirven para probar que el mecanismo respeta la configuración.
  [Decisiones pendientes](../../docs/specs/reservas-vuelos/plan.md#decisiones-de-diseño-pendientes)
- El diseño de despliegue en AWS mantiene una tarea de la API y PostgreSQL en RDS. El plan de
  infraestructura debe vincular el commit, el digest de la imagen y la evidencia de las pruebas.
  La promoción efectiva a `laboratory` y `main` queda sujeta al flujo que se acuerde para esos
  ambientes. [Diseño de AWS](../../docs/aws.md) · [Especificación de IaC](../../docs/iac.md)

## Flujo de trabajo y verificación

1. Sincronizar `feature` con `integration` antes de cada avance. Publicar cambios pequeños y
   verificables mediante una pull request de `feature` a `integration`. Actualizar la bitácora con
   las decisiones, los cambios, las verificaciones y los pendientes. [Flujo del repositorio](../../AGENTS.md)
2. Verificar cada incremento en el nivel que corresponda. Las reglas aisladas se cubren con pruebas
   unitarias, la persistencia con integración sobre PostgreSQL, y los recorridos de usuario con
   Chromium. Para concurrencia y vencimiento, usar dos sesiones independientes y un reloj
   controlable según el caso. [Contrato del entorno de pruebas](../../docs/specs/reservas-vuelos/test-entorno.md)
3. En la revisión de cambios de comportamiento, comprobar el criterio de aceptación, la prueba y
   el cambio antes de dar por verificado el resultado. Vincular la evidencia a la historia o
   subtarea correspondiente. [Flujo de calidad](../../docs/skills-desarrollo.md#orden-de-trabajo-por-incremento)
4. Registrar el uso de IA, las decisiones técnicas y las correcciones relevantes cuando influya
   en el resultado. El cambio asistido se revisa y verifica con los mismos criterios del incremento.
   [Registro de uso de IA](../../docs/ia.md)

## Governance

- El plan de cada incremento debe revisar el cumplimiento de esta constitución antes y después del
  diseño. La pull request registra la evidencia de las reglas aplicables y cualquier decisión que
  deba cerrarse para aceptar el cambio.
- Las enmiendas se revisan por pull request. Deben identificar el motivo, las reglas afectadas y
  el impacto sobre las especificaciones, los contratos y las pruebas. La bitácora registra la
  decisión y el tratamiento de los pendientes.
- La versión de la constitución sigue SemVer. Se incrementa la versión mayor al retirar o
  redefinir una regla de forma incompatible, la menor al incorporar o ampliar una regla, y la de
  parche al aclarar la redacción sin cambiar su alcance.

**Version**: 1.0.0 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-02
