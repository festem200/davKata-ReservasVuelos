# Contrato de vistas de reservas

Este es el contrato de la primera entrega. Los nuevos pasos de compra y la sustitución del panel
público quedan en el [contrato de vistas de experiencia nacional](../incrementos/experiencia-nacional/contracts/ui.md).

Las vistas consumen el [contrato HTTP y SSE](http-sse.md). Los selectores de prueba y los campos observables existentes se mantienen para implementar con TDD.

## Búsqueda y mapa

- `/` presenta los campos **Origen**, **Destino** y **Fecha** y la acción **Buscar vuelos**. La lista muestra horario, tarifa y estado del resultado. Para un vuelo `V001`, el estado sigue disponible mediante `estado-vuelo-V001`. Se muestran la validación del día de origen y los cambios de estado sin recarga.
- `/vuelos/:vueloId` presenta los asientos con sus estados y **Iniciar pago** para una selección disponible. Una selección provisional usa `aria-pressed` y los identificadores `asiento-12A` y `estado-12A` para ese asiento. `useReducer` aplica las acciones de selección y las lecturas confirmadas. Cuando la disponibilidad cambia, la interfaz indica el nuevo estado y permite elegir otro asiento. [Decisión del frontend](../../../architecture.md#decisión-de-frontend)

## Pago simulado y boleto

- Tras `201` al iniciar pago, abrir `/pago/:bloqueoId`. Conservar esta dirección en una recarga o al abrirla en otra pestaña permite a la misma sesión recuperar el bloqueo y sus plazos desde la API. Otra sesión recibe la respuesta de recurso no encontrado.
- Mostrar un formulario para una tarjeta ficticia de crédito o débito. Mantener sus valores únicamente en la memoria de la vista. Enviar un aviso de actividad cuando se modifica un campo y coordinar los avisos pendientes de la pestaña antes de enviar la confirmación. La confirmación envía únicamente el indicador de pago ficticio. El servidor decide la vigencia real aunque la vista muestre un plazo pendiente.
- Mostrar el boleto con `codigoReserva` y los datos de identificación del vuelo y el asiento al recibir la confirmación. Si el vuelo ya salió, mostrar el motivo y pedir elegir otro vuelo. Si venció el bloqueo, ofrecer volver al mapa. Las restricciones se verifican también al abrir el enlace de pago directamente.

## Panel de ocupación

- `/ocupacion` abre el selector de vuelos. `/vuelos/:vueloId/ocupacion` muestra los tres totales del vuelo activo y permite cambiar la selección. Usar `ocupacion-disponibles`, `ocupacion-bloqueados` y `ocupacion-ocupados` para las pruebas. La lista propia del panel muestra vuelos consultables. Un acceso directo a un vuelo cuya salida pasó informa el motivo y permite elegir otro. [Diseño del panel](../dashboard-hu-04.md)

## Sincronización de las vistas

1. Abrir la suscripción SSE del alcance activo. Al conectar y al reconectar, pedir una lectura HTTP del estado vigente. En búsqueda se usa el canal general de vuelos. En mapa y ocupación se usa el canal del vuelo activo.
2. Al recibir una señal relevante, invalidar la lectura de la vista. Mantener una consulta en curso por vista y repetirla al terminar si llegó otra señal durante esa consulta. Mostrar los totales devueltos por el servidor y aplicar las transiciones del mapa con su reductor.
3. Al cambiar de filtros o de vuelo, cerrar la suscripción anterior y cancelar o descartar sus lecturas. Si se pierde la conexión, indicar que los datos visibles están pendientes de actualizar y recuperar el estado vigente al reconectar.
