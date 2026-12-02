# Especificación funcional de reservas de vuelos

Esta especificación se basa en las historias de usuario de la sección 3 de la prueba técnica. Los escenarios describen los resultados que se comprobarán cuando el prototipo esté disponible.

## HU-01 Buscar vuelos

El usuario puede buscar vuelos por origen, destino y fecha. Cada resultado muestra los horarios y las tarifas. Las actualizaciones de estado de los vuelos se reflejan en la lista sin recargar la página.

- Al buscar con una combinación que tiene vuelos disponibles, se muestran los vuelos que coinciden con los filtros, con su horario y tarifa.
- Con la lista abierta, un cambio de estado de un vuelo mostrado, como cancelación, retraso o agotamiento, se refleja sin recarga manual.

## HU-02 Seleccionar y bloquear un asiento

El cliente puede seleccionar un asiento disponible en el mapa interactivo y bloquearlo temporalmente mientras completa los datos de pago.

- Cuando un cliente bloquea un asiento, otro cliente que consulta el mismo vuelo ve el asiento bloqueado sin recargar la página.
- Si dos clientes intentan bloquear simultáneamente el mismo asiento disponible del mismo vuelo, solo uno obtiene el bloqueo. El otro ve el asiento bloqueado y puede elegir otro.
- Si el bloqueo vence antes de que se confirme la compra, el asiento vuelve a estar disponible en las dos sesiones, sin recargar la página. Cualquiera de los clientes puede volver a solicitar el bloqueo.

## HU-03 Confirmar una reserva

El cliente puede confirmar la compra con datos ficticios de pago y recibir un boleto con un código de reserva único.

- Una confirmación exitosa devuelve el código de reserva y cambia el asiento a ocupado de forma permanente.
- Los otros clientes conectados ven el asiento ocupado y dejan de poder seleccionarlo sin recargar la página.
- Intentos concurrentes de confirmar el mismo asiento generan como máximo una reserva confirmada para ese asiento dentro del vuelo.

## HU-04 Consultar la ocupación del vuelo

El administrador o espectador puede consultar el total de asientos disponibles, bloqueados y ocupados de un vuelo.

- Al bloquear un asiento, disminuye en uno el total de disponibles y aumenta en uno el de bloqueados.
- Al vencer un bloqueo, disminuye en uno el total de bloqueados y aumenta en uno el de disponibles.
- Al confirmar una reserva, disminuye en uno el total de bloqueados y aumenta en uno el de ocupados.
- Las tres actualizaciones se reflejan en la vista abierta sin recargar la página.
