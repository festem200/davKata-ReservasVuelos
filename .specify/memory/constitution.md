# davKata-ReservasVuelos Constitution

## Core Principles

### I. Especificar antes de implementar

Cada incremento debe tener en `docs/` una historia o alcance, criterios de aceptación observables,
decisiones de arquitectura aplicables y un contrato que cubra las interfaces afectadas. Los cambios
en un contrato se acuerdan entre quienes trabajan en backend, frontend e integración antes de que
las partes dependan de ellos. El `spec.md` vigente es la fuente de verdad del comportamiento y
del alcance. [Especificación funcional de la kata](../../docs/specs/reservas-vuelos/spec.md)

- **Cero código sombra.** El agente de IA debe construir estrictamente lo que documenta
  `spec.md`. Cada cambio de comportamiento debe corresponder a un criterio de aceptación.
  La regla incluye rutas alternativas y comportamientos desactivados. El envío de correos,
  los perfiles complejos y otros añadidos quedan fuera del alcance mientras `spec.md` siga
  sin especificarlos.
- Si una instrucción del usuario contradice esta constitución o el `spec.md`, o si el agente
  detecta una falla lógica en el comportamiento especificado, debe detenerse antes de editar el
  código fuente. Debe señalar la instrucción, regla o criterio en conflicto, explicar el problema
  y solicitar que se actualice `spec.md`. Solo puede reanudar la implementación cuando la
  especificación corregida sea coherente con la constitución. Si se requiere cambiar un principio,
  se tramita primero la enmienda mediante el procedimiento de gobierno.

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

**Backend.** El prototipo usa un monolito modular con Node.js, Express y TypeScript. Vuelos
resuelve las consultas y entrega el estado inicial del vuelo. Reservas controla las transiciones
del inventario, desde el inicio del pago hasta la liberación o confirmación. Actualizaciones
difunde los cambios confirmados por SSE. Express adapta las solicitudes y respuestas HTTP, y
PostgreSQL guarda el estado y aplica las transacciones. Las reglas de reservas se prueban de
forma aislada, con HTTP, persistencia y SSE en los límites del módulo. El prototipo opera con una
sola instancia de la API para registrar el orden de recepción. Un diseño con varias instancias
debe resolver esa coordinación antes de adoptarse. [Arquitectura del backend](../../docs/architecture.md#arquitectura-del-prototipo)

**Frontend.** React, TypeScript y Vite sostienen las vistas de búsqueda, mapa, pago y ocupación.
Los componentes presentan el estado y recogen las acciones de la persona. Las consultas y
operaciones pasan por HTTP y los cambios confirmados llegan por SSE. El mapa usa `useReducer`
con acciones tipadas para aplicar la selección provisional, las respuestas del inicio de pago y
los eventos de disponibilidad. El estado compartido que muestra la interfaz proviene del servidor.
[Decisión de frontend](../../docs/architecture.md#decisión-de-frontend)

### VI. Validar entradas y traducir errores para el usuario

El frontend debe validar los campos que pueda comprobar antes de enviar la solicitud e indicar
qué debe corregir la persona. El backend debe validar los tipos, formatos y campos obligatorios
de la ruta, la consulta y el cuerpo según el contrato, incluso cuando la solicitud venga de la
interfaz. Las reglas de negocio y el estado vigente se comprueban en el servidor.

La API debe devolver el estado HTTP que corresponda al resultado, con los campos públicos que
define el contrato. Los errores crudos, las trazas de pila, los detalles de infraestructura y los
mensajes de excepciones quedan exclusivamente en el diagnóstico interno.

| Estado HTTP | Uso |
| --- | --- |
| `400 Bad Request` | Solicitud mal formada o campos inválidos según el contrato. |
| `401 Unauthorized` | La operación exige autenticación y faltan credenciales válidas. Incluye el desafío correspondiente en `WWW-Authenticate`. |
| `409 Conflict` | La operación entra en conflicto con el estado vigente del recurso, como un asiento bloqueado u ocupado. |
| `500 Internal Server Error` | Falla inesperada del servidor. La respuesta pública usa un mensaje genérico seguro. |

El frontend debe traducir el código público y el estado a un mensaje claro que indique qué puede
hacer la persona. Por ejemplo, si recibe `409` con `ASIENTO_NO_DISPONIBLE` y estado `ocupado`,
actualiza el mapa y muestra «El asiento ya ha sido reservado. Elige otro». Ante una falla técnica
desconocida, muestra un mensaje comprensible. La revisión debe comprobar tanto el código HTTP
como el mensaje visible y la ausencia de detalles internos en las respuestas.
[Contrato de HU-02](../../docs/specs/reservas-vuelos/contrato-hu-02.md#inicio-de-pago-y-conflicto) ·
[Semántica HTTP, RFC 9110](https://www.rfc-editor.org/rfc/rfc9110.html#section-15)

### VII. Mantener un catálogo nacional y una búsqueda comprensible

La kata ofrece vuelos cuyo origen y destino están en Colombia. La reserva conserva el pago
ficticio con tarjeta. La reserva con millas queda fuera del alcance.

- La búsqueda debe ofrecer opciones que correspondan a aeropuertos y rutas habilitados en el
  catálogo del servidor. Cada opción identifica la ciudad, el aeropuerto y su código IATA cuando
  exista. La interfaz distingue aeropuertos que sirven a una misma ciudad. Los campos tienen
  etiquetas visibles, admiten navegación por teclado y usan los iconos como apoyo visual.
- Cuando existan datos públicos adecuados, el catálogo de la demo debe usarlos para seleccionar
  aeropuertos y trayectos nacionales. La carga registra la fuente, la fecha de corte, la licencia
  y el criterio de selección, y se puede repetir sin duplicar registros. Los horarios, tarifas y
  cupos generados deben quedar identificados como simulados. Así, los trayectos históricos sirven
  de referencia y la persona puede reconocer qué oferta corresponde a la demostración.
  [Tráfico origen-destino de Aerocivil](https://www.datos.gov.co/d/gb6w-ynu4)
- El contenido editorial de la portada debe dejar accesible la búsqueda. Las noticias deben
  indicar su fuente y fecha. Las campañas y promociones simuladas deben identificarse como
  contenido de demostración.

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

## Versionamiento y promoción entre ramas

- Las publicaciones de la aplicación usan SemVer (`MAJOR.MINOR.PATCH`). Incrementar `PATCH` para
  correcciones compatibles, `MINOR` para funcionalidades compatibles y `MAJOR` para cambios
  incompatibles con los contratos públicos. Subir una versión a `main` exige una versión estable
  nueva, superior a la última publicada, aun cuando el cambio sea un parche. [SemVer 2.0.0](https://semver.org/spec/v2.0.0.html)
- Cada promoción de una publicación identifica el ambiente con una versión distinta.
  `integration` usa el sufijo `-alpha.N`, `laboratory` usa `-rc.N` y `main` publica la versión
  estable. Por ejemplo, una corrección de `1.2.3` pasa por `1.2.4-alpha.1` en `integration`,
  `1.2.4-rc.1` en `laboratory` y `1.2.4` en `main`. Cada nueva compilación candidata incrementa
  el número de su prelanzamiento. Los avances de `feature` se revisan por pull request. La versión
  se asigna al preparar una publicación.
- Registrar cada versión publicada con su etiqueta Git, como `v1.2.4`, rama, commit y evidencia de pruebas.
  Cuando se despliegue una imagen, vincular también su digest. La promoción de `laboratory` a
  `main` cambia la identificación de la versión y conserva el digest de la imagen validada.
  [Contrato de despliegue](../../docs/iac.md#repositorios-y-contrato-de-despliegue)

## Governance

- El plan de cada incremento debe revisar el cumplimiento de esta constitución antes y después del
  diseño. La pull request registra la evidencia de las reglas aplicables y cualquier decisión que
  deba cerrarse para aceptar el cambio.
- Las enmiendas se revisan por pull request. Deben identificar el motivo, las reglas afectadas y
  el impacto sobre las especificaciones, los contratos y las pruebas. La bitácora registra la
  decisión y el tratamiento de los pendientes.
- La constitución mantiene su propia versión SemVer. Se incrementa la versión mayor al retirar o
  redefinir una regla de forma incompatible, la menor al incorporar o ampliar una regla, y la de
  parche al aclarar la redacción sin cambiar su alcance.

**Version**: 1.2.0 | **Ratified**: 2026-12-02 | **Last Amended**: 2026-12-02
