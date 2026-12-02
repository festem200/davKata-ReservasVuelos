# Especificación técnica y plan de desarrollo

Este borrador traduce la [especificación funcional](spec.md) en reglas técnicas y verificaciones para la implementación. Las secciones 4 a 7 del enunciado sirven de referencia para la arquitectura y la entrega.

## Reglas técnicas

El estado de un asiento se identifica dentro de su vuelo. El servidor debe resolver las solicitudes concurrentes y aceptar como máximo un bloqueo activo o una reserva confirmada para ese asiento, según su estado. Las métricas de ocupación deben corresponder al estado de los asientos del vuelo.

| Estado actual del asiento | Operación | Estado resultante |
| --- | --- | --- |
| Disponible | Bloqueo aceptado. | Bloqueado. |
| Bloqueado | Vence el bloqueo sin confirmación. | Disponible. |
| Bloqueado | Se confirma la reserva con el bloqueo vigente. | Ocupado. |

Cada transición actualiza el mapa de asientos y la vista de ocupación. Los cambios de estado del vuelo actualizan la lista de resultados.

## Primer incremento

Validar el bloqueo y el vencimiento con un vuelo de prueba en dos sesiones independientes (HU-02). Las dos sesiones consultan el mismo asiento disponible y solicitan el bloqueo al mismo tiempo. Se comprueba que hay un solo bloqueo activo y que ambas sesiones muestran el asiento bloqueado. Cuando vence, ambas lo muestran disponible sin recargar la página y se puede volver a bloquear.

## Decisiones de diseño pendientes

- Seleccionar el patrón arquitectónico, el stack y la persistencia, y justificar la elección en [arquitectura](../../architecture.md).
- Definir los contratos de la API y de las actualizaciones en tiempo real, incluido cómo los clientes obtienen el estado inicial del vuelo y de sus asientos.
- Elegir el mecanismo que resolverá la concurrencia y permitirá aplicar de forma consistente el bloqueo, el vencimiento y la confirmación.
- Fijar la duración del bloqueo y precisar cómo se resuelve una confirmación que coincide con el vencimiento. El enunciado da de 5 a 10 minutos como ejemplo de duración.

## Orden de desarrollo y verificación

- [x] Documentar las transiciones de estado del asiento y el escenario inicial de bloqueo y vencimiento.
- [ ] Definir la arquitectura, los contratos y los comandos de ejecución local.
- [ ] Implementar el mapa, el bloqueo y el vencimiento. Probar con dos sesiones y solicitudes simultáneas para el mismo asiento (HU-02).
- [ ] Implementar la confirmación con pago ficticio. Verificar el código de reserva y comprobar que no se crean reservas duplicadas para el mismo asiento (HU-03).
- [ ] Implementar la búsqueda y comprobar los cambios de estado del vuelo con la lista abierta (HU-01).
- [ ] Implementar la vista de ocupación y comprobar los tres cambios de estado con dos sesiones abiertas (HU-04).
- [ ] Verificar la instalación y ejecución local, completar la documentación obligatoria y revisar la lista de entrega de la sección 7 del enunciado.
