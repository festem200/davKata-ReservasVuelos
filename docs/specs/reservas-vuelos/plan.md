# Especificación técnica y plan de desarrollo

Este borrador traduce la [especificación funcional](spec.md) en reglas técnicas y verificaciones para la implementación. Las secciones 4 a 7 del enunciado sirven de referencia para la arquitectura y la entrega.

## Reglas técnicas

- El estado de un asiento se identifica dentro de su vuelo. Sus estados son disponible, bloqueado temporalmente y ocupado.
- Un asiento disponible puede bloquearse. Un bloqueo activo puede dar lugar a una confirmación o expirar. Al expirar, el asiento vuelve a estar disponible.
- El servidor debe resolver las solicitudes concurrentes sobre el mismo asiento. Para un asiento de un vuelo solo puede existir un bloqueo activo o una reserva confirmada según el estado del asiento.
- Los cambios de estado del vuelo y las transiciones de bloqueo, expiración y confirmación deben reflejarse en las vistas conectadas que correspondan.
- Las métricas de ocupación deben corresponder al estado de los asientos del vuelo.

| Cambio | Vistas que se actualizan |
| --- | --- |
| Cambio de estado del vuelo | Lista de resultados. |
| Bloqueo temporal de un asiento | Mapa de asientos y vista de ocupación. |
| Liberación por vencimiento | Mapa de asientos y vista de ocupación. |
| Confirmación de reserva | Mapa de asientos y vista de ocupación. |

## Decisiones de diseño pendientes

- Seleccionar el patrón arquitectónico, el stack y la persistencia, y justificar la elección en [arquitectura](../../architecture.md).
- Definir los contratos de la API y de las actualizaciones en tiempo real, incluido cómo los clientes obtienen el estado inicial del vuelo y de sus asientos.
- Elegir el mecanismo que resolverá la concurrencia y permitirá aplicar de forma consistente el bloqueo, el vencimiento y la confirmación.
- Fijar la duración del bloqueo. El enunciado da de 5 a 10 minutos como ejemplo.

## Orden de desarrollo y verificación

- [ ] Definir la arquitectura, el modelo de estado, los contratos y los comandos de ejecución local.
- [ ] Implementar la búsqueda y comprobar los cambios de estado del vuelo con la lista abierta (HU-01).
- [ ] Implementar el mapa, el bloqueo y el vencimiento. Probar con dos sesiones y solicitudes simultáneas para el mismo asiento (HU-02).
- [ ] Implementar la confirmación con pago ficticio. Verificar el código de reserva y comprobar que no se crean reservas duplicadas para el mismo asiento (HU-03).
- [ ] Implementar la vista de ocupación y comprobar los tres cambios de estado con dos sesiones abiertas (HU-04).
- [ ] Verificar la instalación y ejecución local, completar la documentación obligatoria y revisar la lista de entrega de la sección 7 del enunciado.
