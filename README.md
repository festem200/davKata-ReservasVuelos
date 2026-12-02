# Sistema de Reservas de Vuelos en Tiempo Real

Prototipo para buscar vuelos, elegir un asiento, confirmar una reserva con datos de pago ficticios y consultar la ocupación del vuelo. La selección es provisional. Cuando el servidor acepta el inicio del pago, el asiento se bloquea por hasta 10 minutos. Los cambios de estado se reflejan en los clientes conectados sin recargar la página.

## Estructura del proyecto

| Ruta | Contenido |
| --- | --- |
| `backend/` | Código del servidor y la API. |
| `frontend/` | Código de la aplicación cliente. |
| `shared/` | Espacio opcional para tipos, DTOs o utilidades compartidas. |
| `docs/` | Especificaciones, arquitectura, uso de IA y bitácora. |

## Ejecución local

El proyecto está en etapa de especificación. Las instrucciones de instalación y ejecución se incorporarán con la primera implementación ejecutable.

## Documentación

- [Especificación funcional](docs/specs/reservas-vuelos/spec.md)
- [Especificación técnica y plan de desarrollo](docs/specs/reservas-vuelos/plan.md)
- [Arquitectura y decisiones técnicas](docs/architecture.md)
- [Uso de inteligencia artificial](docs/ia.md)
- [Bitácora del proyecto](docs/bitacora.md)
