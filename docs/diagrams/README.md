# Diagramas de reservas de vuelos

Diseño para revisar antes de la implementación. Cada vista PNG se exportó desde su archivo editable de draw.io, siguiendo el formato de `davKata-CoreEcommerce`.

## Arquitectura de la aplicación

React consulta y opera por HTTP. Una instancia de Express ordena los inicios de pago por asiento. PostgreSQL confirma las transiciones y Express publica los cambios por SSE. [Decisiones de arquitectura](../architecture.md) · [Editar en draw.io](diagrama-arquitectura.drawio)

![Componentes de la aplicación, persistencia y actualización en tiempo real.](diagrama-arquitectura.png)

## Base de datos propuesta

El par `(vueloId, asientoId)` identifica el inventario. El modelo permite conservar el historial de bloqueos y una reserva confirmada por asiento. [Modelo de datos](../specs/reservas-vuelos/data-model.md) · [Editar en draw.io](diagrama-bd.drawio)

![Entidades, claves, cardinalidades y restricciones del modelo lógico PostgreSQL.](diagrama-bd.png)
