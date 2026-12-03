# Especificación funcional de reservas de vuelos

- **Rama de trabajo** `feature`
- **Creada** 2026-12-02
- **Estado** Revisada para planificación

Esta especificación se basa en las historias de usuario de la sección 3 de la prueba técnica. Los escenarios describen los resultados que se comprobarán cuando el prototipo esté disponible.

## Objetivo y alcance

Demostrar un recorrido completo de reserva de vuelos. El cliente busca un vuelo, elige un asiento, simula el pago con datos ficticios de una tarjeta de crédito o débito y obtiene el boleto con su código de reserva en la aplicación. Las sesiones que consultan el vuelo ven los cambios de disponibilidad y ocupación sin recargar la página.

- **Fuera de alcance.** Integración con pasarelas y procesamiento de pagos reales.
- **Fuera de alcance.** Notificaciones externas, incluidos los correos transaccionales, los avisos externos de confirmación, la mensajería CMS y WhatsApp.

## Clarifications

### Session 2026-12-02

- Q: ¿Qué zona horaria debe definir qué significa «hoy» al buscar vuelos? → A: La zona horaria del aeropuerto de origen del vuelo.
- Q: ¿Debe poder confirmar la reserva quien tenía un asiento bloqueado si la hora de salida del vuelo ya pasó? → A: Se rechaza la confirmación, incluso si el bloqueo sigue vigente.
- Q: ¿Desde dónde puede continuar el pago quien ya obtuvo un bloqueo vigente? → A: Desde cualquier pestaña de la misma sesión del navegador, incluso después de recargar.
- Q: ¿Debe aceptarse una confirmación que llega antes de vencer el bloqueo, pero que el servidor alcanza a verificar después del vencimiento? → A: Se rechaza si el bloqueo ya venció cuando el servidor verifica la confirmación.

## User Scenarios & Testing

### HU-02 Seleccionar y bloquear un asiento

El cliente selecciona provisionalmente un asiento disponible en el mapa interactivo. Cuando el cliente pulsa **Iniciar pago**, el servidor comprueba la disponibilidad y, si acepta la operación, bloquea el asiento por un máximo de 10 minutos. Si la reserva sigue sin confirmarse al alcanzar ese límite o el usuario cumple el criterio de inactividad antes del vencimiento, el asiento vuelve a estar disponible.

**Prioridad P1.** El bloqueo establece quién puede continuar al pago cuando dos sesiones compiten por el mismo asiento.

**Prueba independiente.** Abrir un vuelo con un asiento disponible en dos sesiones y alternar cuál inicia primero el pago. Verificar quién conserva el bloqueo y qué ve cada sesión cuando se libera.

- Cuando un cliente selecciona un asiento en el mapa, el asiento sigue disponible para las demás sesiones y el total de bloqueados permanece igual.
- Cuando el servidor acepta el inicio del pago, las demás sesiones que consultan el vuelo ven el asiento bloqueado sin recargar la página.
- Si dos clientes pulsan **Iniciar pago** para el mismo asiento disponible del mismo vuelo, el cliente cuya solicitud válida llega primero al servidor obtiene el bloqueo y puede continuar con el pago. Si el bloqueo sigue vigente cuando se atiende la otra solicitud, el segundo cliente ve el asiento bloqueado y recibe un aviso para elegir otro.
- Si el bloqueo sigue activo al cumplirse 10 minutos desde su concesión y la reserva sigue sin confirmarse, el asiento vuelve a estar disponible en todas las sesiones sin recargar la página, aunque se haya editado el formulario de pago recientemente.
- Si pasan 3 minutos desde la concesión sin que el cliente edite el formulario de pago, el asiento vuelve a estar disponible en las sesiones conectadas. Cada edición de un campo reinicia ese contador y el límite absoluto sigue siendo de 10 minutos desde la concesión.

### HU-03 Confirmar una reserva

El cliente con un bloqueo vigente para un vuelo cuya salida aún no ha pasado ingresa datos ficticios de una tarjeta de crédito o débito. Tras completar el pago simulado, la aplicación confirma la reserva y muestra el boleto con un código de reserva único.

**Prioridad P2.** Completa el recorrido de reserva a partir de un asiento bloqueado.

**Prueba independiente.** Preparar un asiento con un bloqueo vigente para la sesión de prueba. Completar el pago simulado con cada tipo de tarjeta en escenarios separados y verificar el boleto y el estado del asiento.

- Al completar el pago simulado con una tarjeta de crédito o débito ficticia, un bloqueo vigente del cliente y una salida que aún no ha pasado, la aplicación muestra el boleto con el código de reserva y el asiento pasa a ocupado de forma permanente.
- La sesión que obtuvo el bloqueo puede continuar el pago tras recargar o abrir otra pestaña de la misma sesión. Conserva los plazos del bloqueo original y otra sesión no puede usarlo para confirmar.
- Si la hora de salida del vuelo ya pasó al confirmar, la aplicación rechaza la operación e indica el motivo, incluso si el bloqueo sigue vigente. El intento no genera reserva ni boleto.
- Si el servidor verifica la confirmación cuando el plazo de inactividad o el plazo absoluto ya se cumplió, la aplicación informa que el bloqueo venció y pide elegir un asiento. La operación se rechaza aunque la solicitud haya llegado antes del vencimiento.
- Los otros clientes conectados ven el asiento ocupado y dejan de poder seleccionarlo sin recargar la página.
- Intentos concurrentes de confirmar el mismo asiento generan como máximo una reserva confirmada para ese asiento dentro del vuelo.

### HU-01 Buscar vuelos

El usuario puede buscar vuelos por origen, destino y fecha. Cada resultado muestra los horarios y las tarifas. Las actualizaciones de estado de los vuelos se reflejan en la lista sin recargar la página.

**Prioridad P3.** Permite iniciar el recorrido de reserva mediante la búsqueda de un vuelo.

**Prueba independiente.** Preparar vuelos que coincidan y que difieran en cada filtro. Buscar y cambiar el estado de un vuelo que aparece en los resultados con la lista abierta.

- Al buscar con una combinación que tiene vuelos disponibles, se muestran los vuelos que coinciden con los filtros, con su horario y tarifa.
- Si el usuario intenta buscar con una fecha anterior al día actual en el aeropuerto de origen, la aplicación rechaza la consulta y le pide elegir ese día o una fecha posterior. Para ese día quedan fuera las salidas cuya hora ya pasó.
- Si la salida de un vuelo que aparece en la lista ya pasó al intentar consultarlo o seleccionarlo, la aplicación impide continuar con ese vuelo y pide elegir otro.
- Con la lista abierta, un cambio de estado de un vuelo mostrado, como cancelación, retraso o agotamiento, se refleja sin recarga manual.

### HU-04 Consultar la ocupación del vuelo

El administrador o espectador puede consultar el total de asientos disponibles, bloqueados y ocupados de un vuelo.

**Prioridad P4.** Permite verificar en el panel cómo repercuten los cambios del inventario en la ocupación.

**Prueba independiente.** Abrir el panel de un vuelo con totales conocidos y comprobar por separado el efecto de bloquear, liberar y ocupar un asiento.

- La persona puede elegir un vuelo en el panel y ver sus tres totales. [Especificación del panel](dashboard-hu-04.md)
- El panel permite elegir y consultar vuelos cuya fecha y hora de salida aún no hayan pasado. Si se intenta abrir un vuelo que ya salió, solicita elegir otro.
- Al bloquear un asiento, disminuye en uno el total de disponibles y aumenta en uno el de bloqueados.
- Al liberarse un asiento por vencimiento o inactividad, disminuye en uno el total de bloqueados y aumenta en uno el de disponibles.
- Al confirmar una reserva, disminuye en uno el total de bloqueados y aumenta en uno el de ocupados.
- Las tres actualizaciones se reflejan en la vista abierta sin recargar la página.

### Casos límite

- Si otra sesión bloquea u ocupa el asiento después de seleccionarlo, el mapa refleja el estado vigente y la aplicación pide elegir otro asiento.
- Si se cumple un plazo de vencimiento antes de verificar la confirmación o en ese mismo instante, el bloqueo ya venció. El intento no genera boleto ni reserva.
- Si se reciben dos confirmaciones por el mismo asiento del mismo vuelo, como máximo una puede generar una reserva confirmada.
- Si la hora de salida pasa con una lista abierta, al volver a consultar o elegir ese vuelo se comprueba la fecha y la hora vigentes.

## Requirements

### Functional Requirements

- **FR-001 · HU-01.** Buscar vuelos por origen, destino y fecha, y mostrar horarios y tarifas de los resultados que coincidan.
- **FR-002 · HU-01.** Reflejar cancelaciones, retrasos y agotamiento en la lista abierta sin recargarla.
- **FR-003 · HU-02.** Permitir seleccionar provisionalmente un asiento disponible. La selección conserva el estado compartido y los totales del vuelo.
- **FR-004 · HU-02.** Conceder el bloqueo al aceptar la primera solicitud válida de inicio de pago, según el orden de llegada, entre las que compiten por el mismo asiento disponible del mismo vuelo. Avisar a las demás sesiones que intenten bloquearlo mientras siga indisponible y reflejar el bloqueo en las sesiones que consultan el vuelo.
- **FR-005 · HU-02.** Liberar el asiento al cumplirse 10 minutos desde la concesión del bloqueo si este aún lo retiene y la reserva sigue sin confirmarse. Reflejar la liberación en las sesiones conectadas.
- **FR-006 · HU-02.** Liberar un bloqueo sin confirmar después de 3 minutos sin edición del formulario de pago por parte de la sesión que lo obtuvo. El contador comienza al conceder el bloqueo y se reinicia cada vez que el cliente modifica un campo del formulario. El límite absoluto de FR-005 sigue fijo. Reflejar la liberación en las sesiones conectadas.
- **FR-007 · HU-03.** Permitir completar un pago simulado con datos ficticios de una tarjeta de crédito o débito. Una simulación exitosa confirma la reserva si, al verificar la confirmación, el bloqueo del cliente sigue vigente y la hora de salida del vuelo aún no ha pasado. La confirmación marca el asiento como ocupado y muestra el boleto con un código único dentro de la aplicación. El recorrido se completa sin cobro ni conexión a una pasarela de pago.
- **FR-008 · HU-03.** Registrar como máximo una reserva confirmada por asiento y vuelo. Reflejar el asiento ocupado en las demás sesiones y retirarlo de las opciones seleccionables.
- **FR-009 · HU-03.** Limitar la confirmación y la entrega del boleto a la aplicación. La operación genera cero correos transaccionales, mensajes de confirmación externos y avisos por CMS, WhatsApp u otros canales externos.
- **FR-010 · HU-04.** Permitir elegir un vuelo y consultar los totales de asientos disponibles, bloqueados y ocupados. Actualizar los tres totales sin recargar ante cada transición del inventario.
- **FR-011 · HU-01, HU-04.** Interpretar el día de búsqueda y el día actual en la zona horaria del aeropuerto de origen. Rechazar fechas anteriores a ese día. La búsqueda y el panel solo incluyen vuelos cuyo instante de salida sea igual o posterior al momento actual. Volver a comprobar la salida al abrir o elegir un vuelo, incluidos los accesos directos, e indicar cuándo se debe elegir otro.
- **FR-012 · HU-03.** Solo la sesión que obtuvo un bloqueo puede continuar el pago y confirmar con él. La sesión titular puede continuar tras recargar o desde otra pestaña de esa misma sesión mientras el bloqueo siga vigente. Recargar o abrir otra pestaña conserva el plazo absoluto y el tiempo de inactividad acumulado.

### Key Entities

- **Vuelo.** Aeropuerto de origen y su zona horaria, destino, fecha y hora de salida, tarifa, estado y asientos.
- **Asiento de vuelo.** Puede estar disponible, bloqueado u ocupado. Se identifica en el inventario de su vuelo.
- **Bloqueo temporal.** Retención de un asiento para la sesión titular que inició el pago, con momento de concesión y vencimiento.
- **Reserva.** Confirmación de un asiento del vuelo tras completar el pago simulado. Tiene un código único que figura en el boleto.

## Success Criteria

### Measurable Outcomes

- **SC-001 · HU-01.** En la prueba con vuelos que coincidan y que difieran en cada filtro, la lista contiene solo las coincidencias y muestra horario y tarifa. Cuando la fecha del navegador difiere de la del aeropuerto de origen, se rechaza el día anterior en el aeropuerto y se acepta su día actual. Si hay dos salidas para ese día que coinciden con los filtros y una ya pasó, se devuelve la que aún puede elegirse. Las tres variantes de cambio de estado se reflejan con la misma lista abierta.
- **SC-002 · HU-02.** En dos ejecuciones con dos sesiones e inversión del orden de llegada, solo la primera solicitud válida obtiene el bloqueo activo. Si la reserva sigue pendiente, ambas sesiones ven el asiento disponible a los 3 minutos sin edición. En el escenario con ediciones a intervalos menores de 3 minutos, lo ven disponible a los 10 minutos desde la concesión.
- **SC-003 · HU-03.** Los dos recorridos de pago simulado, uno con crédito y otro con débito, muestran cada uno un boleto con un código distinto dentro de la aplicación. Se verifican cero cobros reales y cero notificaciones externas. Los intentos concurrentes por un asiento producen como máximo una reserva confirmada. Si la verificación ocurre después de la salida del vuelo o con el bloqueo ya vencido, se generan cero reservas y cero boletos, aunque la solicitud haya llegado antes del plazo.
- **SC-004 · HU-04.** En los tres escenarios de bloqueo, liberación y ocupación, cada total afectado cambia en una unidad en la vista abierta y coincide con el estado del inventario del vuelo. Si se abre el enlace de un vuelo que ya salió, el panel pide elegir otro.
- **SC-005 · HU-03.** Con un bloqueo vigente, la sesión titular puede continuar tras recargar y desde otra pestaña de esa sesión, con el tiempo restante del bloqueo original. Una sesión distinta obtiene cero reservas y cero boletos al intentar confirmar con ese bloqueo.

## Assumptions

- La demostración utiliza datos ficticios de tarjeta y vuelos con inventario preparado para repetir los escenarios.
- La comprobación de concurrencia y las vistas compartidas usan dos sesiones independientes sobre el mismo vuelo.
