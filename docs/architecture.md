# Arquitectura y decisiones técnicas

## Componentes previstos

El cliente presenta la búsqueda, el mapa de asientos, la confirmación y la vista de ocupación. El servidor recibe las operaciones de reserva, coordina el estado de los asientos y comunica los cambios a los clientes conectados. El [plan técnico](specs/reservas-vuelos/plan.md) recoge las reglas que deben cumplir esos componentes.

## Diagrama y justificación

Pendientes de elegir el patrón arquitectónico. El diagrama documentará el cliente, el servidor, el canal de actualizaciones y la persistencia.

## Concurrencia y estado en tiempo real

Dos solicitudes simultáneas por el mismo asiento deben dar lugar a un solo bloqueo activo. Cuando un bloqueo vence, el asiento vuelve a estar disponible. Una confirmación exitosa deja el asiento ocupado de forma permanente. Los clientes deben reflejar esos cambios en el mapa y en las métricas de ocupación.

## Decisiones técnicas pendientes

| Decisión | Aspecto que se debe justificar |
| --- | --- |
| Patrón arquitectónico y stack | Responsabilidades de cada módulo y alcance del prototipo. |
| Persistencia y concurrencia | Cómo se resuelven las solicitudes simultáneas y las transiciones de estado. |
| Comunicación en tiempo real | Cómo reciben y reflejan los clientes cada actualización. |
| Expiración del bloqueo | Duración del bloqueo, detección del vencimiento y difusión de la liberación. |
