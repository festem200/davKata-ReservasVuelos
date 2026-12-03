# Especificación funcional de reservas de vuelos

- **Rama de trabajo** `feature`
- **Creada** 2026-12-02
- **Estado** Revisada para planificación

Esta especificación se basa en las historias de usuario de la sección 3 de la prueba técnica. Los escenarios describen los resultados que se comprobarán cuando el prototipo esté disponible.

## Objetivo y alcance

Demostrar un recorrido completo de reserva de vuelos dentro de Colombia. La persona busca un viaje de solo ida o ida y regreso, compara las salidas, registra a los pasajeros, elige un asiento por pasajero y tramo, revisa el total, realiza un pago ficticio y obtiene la confirmación en la aplicación. El administrador con sesión iniciada puede observar la cabina y los cambios de ocupación sin recargar.

El [incremento de experiencia nacional](incrementos/experiencia-nacional/spec.md) amplía las cuatro historias. Los bocetos guían la secuencia, la selección de vuelos y la visualización en dos dimensiones de la cabina, con diseño visual propio de la kata. Quedan fuera los vuelos internacionales, la reserva con millas y las cuentas para pasajeros. El panel es de consulta.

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

#### Selección por pasajero y tramo

- Tras registrar a los pasajeros, la persona abre la cabina del vuelo de ida y, cuando corresponda, la del regreso. La vista identifica el vuelo y muestra filas, columnas, pasillos y una leyenda para disponible, selección provisional, bloqueado y ocupado. El estado se distingue por texto o símbolo además del color.
- Cada pasajero tiene una plaza por tramo. Dos pasajeros no pueden elegir la misma plaza del mismo vuelo. El resumen identifica pasajero, tramo y asiento. Si un cambio en vivo invalida una selección, se identifica esa plaza y se conservan las demás elecciones válidas.
- Cada pasajero se presenta con un icono de perfil, su número y nombre visibles. La opción activa se distingue visualmente y comunica su estado a tecnologías de asistencia.
- **Iniciar pago** exige todas las asignaciones válidas y concede los bloqueos del viaje en conjunto. Si una plaza ya no está disponible, el intento deja cero bloqueos nuevos e identifica el conflicto. Se aplica la prioridad de llegada también cuando compiten una solicitud individual y otra de varias plazas.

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

#### Datos de pasajeros, pago y confirmación del viaje

- Después de elegir vuelos y antes de los asientos, se piden por pasajero nombre, apellidos, cédula, correo y teléfono de demostración. Los nombres y apellidos no pueden quedar en blanco, la cédula se ingresa con dígitos, el correo tiene formato de dirección y el teléfono admite dígitos con prefijo internacional opcional. La vista indica qué campo falta o debe corregirse. Al volver a un paso anterior se conservan los datos y las elecciones compatibles.
- En Pasajeros se muestran los vuelos elegidos con origen, destino, fecha y horarios por tramo. Cada tramo permite volver directamente a sus opciones de horario con la búsqueda precargada. Al volver a Pasajeros se conservan los campos digitados y las demás elecciones que sigan siendo compatibles.
- El resumen de pago identifica los pasajeros, vuelos, plazas, importes de los tramos, cargos de asiento si los hay y total simulado en COP. Los datos de tarjeta son ficticios y quedan en el formulario. La reserva conserva los datos de pasajeros asociados a la confirmación.
- Antes de confirmar, el resumen presenta cada tramo con ciudades, número de vuelo, horarios y asientos por pasajero. El total y los plazos de reserva se distinguen del formulario de tarjeta también en pantalla estrecha.
- La confirmación del viaje asigna todas las plazas en conjunto. Si algún bloqueo venció, la sesión no es titular o un tramo dejó de ser elegible, el intento genera cero reservas y cero boletos. Al finalizar, la persona ve el código de confirmación y el boleto con los tramos y asientos de cada pasajero. Se conserva la reanudación del pago desde pestañas de la sesión titular con los plazos originales.
- Los códigos que se muestran en la confirmación de viaje y en los boletos tienen seis dígitos. Cada referencia es única, se mantiene al volver a consultar la confirmación y está disponible para reservas anteriores.
- La confirmación agradece la compra, resume el origen, destino y las horas de cada tramo, y presenta un comprobante de pago simulado con el importe de cada pasajero y el total confirmado. Una animación breve del avión apoya la lectura de la ruta y se omite con movimiento reducido.

### HU-01 Buscar vuelos

El usuario puede buscar vuelos nacionales por origen, destino, fechas y número de pasajeros. Cada resultado muestra salida, llegada, duración, tarifa simulada en COP y estado. Las actualizaciones de estado se reflejan en la lista sin recargar la página.

**Prioridad P3.** Permite iniciar el recorrido de reserva mediante la búsqueda de un vuelo.

**Prueba independiente.** Preparar vuelos que coincidan y que difieran en cada filtro. Buscar y cambiar el estado de un vuelo que aparece en los resultados con la lista abierta.

- Al buscar con una combinación que tiene vuelos disponibles, se muestran los vuelos que coinciden con los filtros, con su horario y tarifa.
- Si el usuario intenta buscar con una fecha anterior al día actual en el aeropuerto de origen, la aplicación rechaza la consulta y le pide elegir ese día o una fecha posterior. Para ese día quedan fuera las salidas cuya hora ya pasó.
- Si la salida de un vuelo que aparece en la lista ya pasó al intentar consultarlo o seleccionarlo, la aplicación impide continuar con ese vuelo y pide elegir otro.
- Con la lista abierta, un cambio de estado de un vuelo mostrado, como cancelación, retraso o agotamiento, se refleja sin recarga manual.

#### Catálogo y selección de vuelos nacionales

- La persona explora las opciones y las filtra por ciudad, aeropuerto o código sin distinguir tildes ni mayúsculas. `Bogota` y `BOG` encuentran El Dorado. `Medellin` y `MDE` encuentran José María Córdova y muestran Rionegro como su ubicación. Las opciones se pueden recorrer y elegir con teclado o toque. Los iconos acompañan las etiquetas visibles.
- Al elegir el origen, el destino muestra los trayectos habilitados desde él. Al cambiar el origen se conserva un destino compatible y se limpia uno incompatible. Antes de buscar se exige seleccionar dos aeropuertos distintos y una fecha válida. Si la ruta es válida y no tiene salidas ese día, el formulario conserva los filtros y permite cambiar la fecha.
- En solo ida se elige una salida y se pasa a pasajeros. En ida y regreso, tras elegir la ida se elige el trayecto inverso en la fecha solicitada, con salida posterior a la llegada de la ida. Cada tramo debe poder atender el número de pasajeros. Si falta un tramo o pierde elegibilidad, se muestra qué elección cambiar antes de avanzar.
- El conjunto de demostración ofrece varios orígenes y destinos colombianos. Usa referencias históricas públicas para lugares y rutas e identifica como simulados los horarios, las tarifas y los cupos. Repetir la carga conserva las salidas, los estados y las reservas existentes sin duplicados.
- En el ambiente de demostración, cada par de ciudades del catálogo tiene vuelos en ambos sentidos. En diciembre de 2026, si todavía no han partido las primeras salidas de la fecha y se usa el inventario inicial, la búsqueda ofrece al menos tres vuelos distintos por sentido. Bogotá a Cali permite seleccionar un regreso de Cali a Bogotá y avanzar a Pasajeros.
- La portada muestra el buscador y, debajo, destinos nacionales ilustrados y una campaña de ejemplo como Black Friday. La campaña se identifica como simulada. Si se incluyen noticias, muestran fuente y fecha. La búsqueda sigue disponible si falla una imagen.

### HU-04 Consultar la ocupación del vuelo

El administrador inicia sesión para elegir un vuelo nacional y consultar los totales y su mapa de cabina en tiempo real. [Panel administrativo](dashboard-hu-04.md)

**Prioridad P4.** Permite verificar en el panel cómo repercuten los cambios del inventario en la ocupación.

**Prueba independiente.** Ingresar con una sesión administrativa y abrir un vuelo con cabina y totales conocidos. Desde otra sesión, bloquear, liberar y ocupar una plaza. Verificar que cambien la plaza exacta y los totales sin recargar.

- La persona puede elegir un vuelo en el panel y ver sus tres totales. [Especificación del panel](dashboard-hu-04.md)
- El selector del panel admite escritura y muestra sugerencias por número de vuelo, ruta y fecha. Cada opción separa el número de la fecha para distinguir las salidas de distintos días. Se puede elegir por teclado o puntero.
- Los filtros de fecha, ciudad de origen y ciudad de destino se pueden combinar para acotar las sugerencias. El panel mantiene abierto el vuelo actual hasta que se selecciona otro.
- El panel permite elegir y consultar vuelos cuya fecha y hora de salida aún no hayan pasado. Si se intenta abrir un vuelo que ya salió, solicita elegir otro.
- Al bloquear un asiento, disminuye en uno el total de disponibles y aumenta en uno el de bloqueados.
- Al liberarse un asiento por vencimiento o inactividad, disminuye en uno el total de bloqueados y aumenta en uno el de disponibles.
- Al confirmar una reserva, disminuye en uno el total de bloqueados y aumenta en uno el de ocupados.
- Las tres actualizaciones se reflejan en la vista abierta sin recargar la página.

- Una visita anónima, una sesión de comprador o una sesión administrativa vencida no accede al panel, su detalle ni sus datos en tiempo real. Con credenciales válidas se puede ingresar, elegir un vuelo y cerrar sesión. La protección también aplica a enlaces directos.
- El encabezado presenta el acceso administrativo como **Iniciar sesión** a una visita anónima y **Cerrar sesión** a una sesión administrativa vigente. Ambas acciones usan el botón rojo redondeado de DaviAir. El cierre de sesión se ofrece desde un solo control en el encabezado.
- La cabina presenta filas, columnas, pasillos, códigos de plaza y una leyenda de disponibilidad. La vista es de solo lectura, los totales coinciden con el mapa y ambos se obtienen del mismo estado del vuelo. El panel no muestra datos de pasajeros ni de pago.
- Si se pierde la conexión, el panel señala que muestra el último estado recibido. Al reconectar recupera el mapa y los totales vigentes. Si cambia el vuelo, las respuestas y los eventos del anterior no alteran la nueva vista.

### Etiquetas y acciones de los formularios

- Los campos de búsqueda, pasajeros, pago e ingreso administrativo, y el selector de vuelo del panel, muestran un icono alusivo junto a su etiqueta visible. Los botones de acción combinan icono y texto. Los iconos complementan las etiquetas y se mantienen fuera del nombre accesible del control.
- La pestaña del navegador muestra el símbolo de avión de DaviAir. Los resultados nacionales de ida y regreso presentan una cabecera ilustrada con ciudades, fecha y pasajeros. Las opciones separan la salida, la llegada, la duración, el número de vuelo y la tarifa para facilitar la comparación.

### Casos límite

- Si otra sesión bloquea u ocupa el asiento después de seleccionarlo, el mapa refleja el estado vigente y la aplicación pide elegir otro asiento.
- Si se cumple un plazo de vencimiento antes de verificar la confirmación o en ese mismo instante, el bloqueo ya venció. El intento no genera boleto ni reserva.
- Si se reciben dos confirmaciones por el mismo asiento del mismo vuelo, como máximo una puede generar una reserva confirmada.
- Si la hora de salida pasa con una lista abierta, al volver a consultar o elegir ese vuelo se comprueba la fecha y la hora vigentes.

- Un campo de aeropuerto sin una opción seleccionada, un par sin ruta habilitada o un regreso cuya salida no sea posterior a la llegada requieren una corrección antes de continuar.
- Si se modifica un tramo o la cantidad de viajeros, se invalidan solo las selecciones incompatibles. Hasta completar las asignaciones no se inicia el pago.
- Si un bloqueo del conjunto vence o un tramo deja de ser elegible antes de confirmar, se informa el motivo y el intento no confirma un subconjunto del viaje.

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

- **FR-013 · HU-01.** Consultar el catálogo colombiano por ciudad, nombre o código de aeropuerto, con sugerencias y selección por teclado o pantalla táctil. El destino usa las rutas habilitadas del origen elegido. La vista identifica búsquedas sin opciones, selecciones inválidas y rutas sin salidas en la fecha solicitada.
- **FR-014 · HU-01.** Elegir viaje de solo ida o ida y regreso y el número de pasajeros. Confirmar una salida por tramo requerido y presentar regreso inverso cuya salida sea posterior a la llegada de la ida. Cada opción muestra salida, llegada, duración, tarifa en COP y estado y permite elegir un vuelo elegible para la cantidad de pasajeros.
- **FR-015 · HU-01.** Cargar aeropuertos y rutas con procedencia pública verificable, período, licencia y regla de selección. Identificar la oferta simulada y conservar identidades de vuelos, historial e inventario al repetir la carga. Cubrir ambos sentidos para los pares Bogotá y Rionegro, Bogotá y Cartagena, Bogotá y Cali, y Rionegro y Cartagena.
- **FR-016 · HU-01.** Mantener el buscador visible antes que el contenido editorial. Mostrar destinos nacionales con imágenes y una campaña marcada como demostración. Si hay noticias, mostrar su fuente y fecha. Un recurso visual ausente no bloquea el buscador.
- **FR-017 · HU-03.** Solicitar y validar por pasajero nombre, apellidos, cédula, correo y teléfono de demostración antes de los asientos. Conservar el avance compatible del itinerario y asociar los datos con los boletos confirmados. Mantenerlos fuera de la vista pública, de otras sesiones y del panel.
- **FR-018 · HU-02.** Mostrar la estructura y las plazas del vuelo de cada tramo con códigos y leyenda. Elegir una plaza por pasajero y tramo, comprobar que las elecciones son distintas dentro de cada vuelo y señalar cambios de disponibilidad en vivo.
- **FR-019 · HU-02, HU-03.** Conceder, liberar y confirmar en conjunto las plazas del viaje. Mantener la prioridad de la primera solicitud válida, preservar la titularidad del bloqueo y los plazos de FR-005 y FR-006, y aplicar la vigencia y elegibilidad de FR-007 a todos los tramos. Si falla una plaza, dejar cero bloqueos nuevos o cero reservas del intento, según la etapa.
- **FR-020 · HU-03.** Presentar antes del pago los tramos, pasajeros, asignaciones y el total simulado en COP, con los cargos desglosados. Tras la confirmación, mostrar el código y los boletos vinculados a los pasajeros y sus tramos. Repetir una confirmación no crea reservas ni boletos adicionales.
- **FR-021 · HU-04.** Exigir una sesión administrativa vigente para la portada del panel, los enlaces directos, los datos y las actualizaciones en vivo del panel. Permitir iniciar y cerrar sesión, e impedir el acceso desde una sesión anónima, compradora, vencida o cerrada.
- **FR-022 · HU-04.** Al consultar el vuelo en el panel, mostrar su cabina y sus totales en un mismo estado, sin datos de pasajeros ni de pago. Aplicar transiciones en vivo, identificar cuando la conexión se pierde y recuperar juntos mapa y totales al reconectar. Al cambiar de vuelo, conservar solo los datos y los eventos del nuevo vuelo.
- **FR-023 · HU-01.** En el ambiente de demostración, programar al menos tres salidas simuladas con horarios diferentes por cada trayecto de referencia de FR-015 y por día calendario del 1 al 31 de diciembre de 2026, inclusive, en la zona horaria del origen. Las salidas del calendario tienen tarifa en COP y una cabina Airbus A320 de 180 plazas, con 30 filas y tres asientos a cada lado del pasillo. La persona puede elegir una plaza disponible desde la primera hasta la última fila. La búsqueda y la selección conservan los filtros de vigencia y disponibilidad.

### Key Entities

- **Aeropuerto y trayecto.** Ubicaciones, aeropuerto que sirve a una ciudad y par ordenado de aeropuertos nacionales habilitados. El catálogo conserva referencia histórica pública.
- **Cabina.** Distribución asignada al vuelo con filas, columnas, pasillos y plazas identificadas.
- **Itinerario y pasajero.** Uno o dos tramos, viajeros de demostración y asignaciones por cada pasajero y tramo.
- **Conjunto de bloqueo y confirmación del viaje.** Plazos compartidos de las plazas del viaje y reservas resultantes vinculadas con sus boletos.
- **Administrador y sesión administrativa.** Identidad habilitada para ver el panel y autorización independiente de la sesión de compra.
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

- **SC-006 · HU-01.** Una búsqueda con teclado y otra en pantalla estrecha permiten escribir `Bogota`, elegir El Dorado, escoger un destino habilitado y elegir vuelo. En un itinerario de ida y regreso se seleccionan exactamente dos tramos inversos con horarios compatibles. Se consultan salidas futuras desde al menos dos orígenes y hacia al menos tres destinos de la demo. Recargar el mismo período produce cero duplicados.
- **SC-007 · HU-02, HU-03.** En un viaje de dos pasajeros de ida y regreso se eligen cuatro plazas distintas por su par vuelo y asiento. Un conflicto parcial en cualquiera deja cero bloqueos nuevos. Cuando todas son elegibles se obtiene una sola confirmación con las cuatro asignaciones, dos boletos y cero cobros o notificaciones externas. Repetir la confirmación no aumenta esos conteos.
- **SC-008 · HU-04.** Un administrador observa tres transiciones consecutivas de una plaza y, para cada una, el estado de la celda y los tres totales coinciden. El panel recupera una transición que ocurrió durante una desconexión. Las visitas anónimas, compradoras o con sesión revocada reciben cero datos o eventos administrativos.
- **SC-009 · HU-01.** El buscador sigue utilizable en escritorio y teléfono, con al menos dos destinos ilustrados y una campaña identificada como demostración. En solo ida e ida y regreso, los controles se redistribuyen según el ancho disponible, sin superponerse ni provocar desplazamiento horizontal de la página. Si una imagen no carga, se puede completar la búsqueda.
- **SC-010 · HU-01.** Con el ambiente de demostración recién cargado y el reloj anterior a la primera salida del mes, las 248 combinaciones de trayecto y fecha de diciembre muestran al menos tres salidas a distintas horas para dos pasajeros. En el navegador se puede elegir una salida el 31 de diciembre y completar la selección de ida y regreso para Bogotá y Cali. Al avanzar el reloj dentro del 31, las salidas que ya pasaron dejan de estar disponibles. Una segunda carga del mes aporta cero duplicados y conserva los estados, las plazas y las reservas previas.

## Assumptions

- La demostración utiliza datos ficticios de tarjeta y vuelos con inventario preparado para repetir los escenarios.
- La comprobación de concurrencia y las vistas compartidas usan dos sesiones independientes sobre el mismo vuelo.
- Los aeropuertos y pares de ciudades de referencia se seleccionan del [tráfico origen-destino de Aerocivil](https://www.datos.gov.co/d/gb6w-ynu4). La [ANI identifica a José María Córdova como aeropuerto de Medellín ubicado en Rionegro](https://www.ani.gov.co/sv/w/la-exposici%C3%B3n-fotogr%C3%A1fica-avances-de-la-infraestructura-lleg%C3%B3-al-aeropuerto-de-rionegro). Los horarios, las tarifas, los cupos y los datos personales de los escenarios son ficticios.
