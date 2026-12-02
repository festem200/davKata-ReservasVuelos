# Especificación funcional de reservas de vuelos

Esta especificación se basa en las historias de usuario de la sección 3 de la prueba técnica. Los escenarios describen los resultados que se comprobarán cuando el prototipo esté disponible.

## HU-01 Buscar vuelos

El usuario puede buscar vuelos por origen, destino y fecha. Cada resultado muestra los horarios y las tarifas. Las actualizaciones de estado de los vuelos se reflejan en la lista sin recargar la página.

- Al buscar con una combinación que tiene vuelos disponibles, se muestran los vuelos que coinciden con los filtros, con su horario y tarifa.
- Con la lista abierta, un cambio de estado de un vuelo mostrado, como cancelación, retraso o agotamiento, se refleja sin recarga manual.

## HU-02 Seleccionar y bloquear un asiento

El cliente selecciona provisionalmente un asiento disponible en el mapa interactivo. Cuando el cliente pulsa **Iniciar pago**, el servidor comprueba la disponibilidad y, si acepta la operación, bloquea el asiento por un máximo de 10 minutos. Si la reserva sigue sin confirmarse al alcanzar ese límite o el usuario cumple el criterio de inactividad antes del vencimiento, el asiento vuelve a estar disponible.

- Cuando un cliente selecciona un asiento en el mapa, el asiento sigue disponible para las demás sesiones y el total de bloqueados permanece igual.
- Cuando el servidor acepta el inicio del pago, las demás sesiones que consultan el vuelo ven el asiento bloqueado sin recargar la página.
- Si dos clientes pulsan **Iniciar pago** para el mismo asiento disponible del mismo vuelo, el cliente cuya solicitud válida llega primero al servidor obtiene el bloqueo y puede continuar con el pago. Si el bloqueo sigue vigente cuando se atiende la otra solicitud, el segundo cliente ve el asiento bloqueado y recibe un aviso para elegir otro.
- Si pasan 10 minutos desde el bloqueo y la reserva sigue sin confirmarse, el asiento vuelve a estar disponible en todas las sesiones sin recargar la página.
- Si se cumple el criterio de inactividad con el bloqueo vigente y la reserva aún sin confirmar, se libera el asiento y el cambio se refleja en las sesiones conectadas. El umbral y qué actividad cuenta están pendientes de definir.

## HU-03 Confirmar una reserva

El cliente puede confirmar la compra con datos ficticios de pago y recibir un boleto con un código de reserva único.

- Una confirmación exitosa con el bloqueo vigente devuelve el código de reserva y cambia el asiento a ocupado de forma permanente.
- Los otros clientes conectados ven el asiento ocupado y dejan de poder seleccionarlo sin recargar la página.
- Intentos concurrentes de confirmar el mismo asiento generan como máximo una reserva confirmada para ese asiento dentro del vuelo.

## HU-04 Consultar la ocupación del vuelo

El administrador o espectador puede consultar el total de asientos disponibles, bloqueados y ocupados de un vuelo.

- La persona puede elegir un vuelo en el panel y ver sus tres totales. [Especificación del panel](dashboard-hu-04.md)
- Al bloquear un asiento, disminuye en uno el total de disponibles y aumenta en uno el de bloqueados.
- Al liberarse un asiento por vencimiento o inactividad, disminuye en uno el total de bloqueados y aumenta en uno el de disponibles.
- Al confirmar una reserva, disminuye en uno el total de bloqueados y aumenta en uno el de ocupados.
- Las tres actualizaciones se reflejan en la vista abierta sin recargar la página.
