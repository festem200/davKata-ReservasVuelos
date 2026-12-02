# Ejemplos de API y frontend

Las rutas, los campos JSON y los datos de esta página son ejemplos para discutir el contrato del prototipo. Los criterios de aceptación se mantienen en la [especificación funcional](specs/reservas-vuelos/spec.md) y el progreso en [GitHub Projects](https://github.com/users/festem200/projects/2).

## API de ejemplo

| Historia | Operación ilustrativa | Resultado esperado |
| --- | --- | --- |
| HU-01 | `GET /api/vuelos?origen=BOG&destino=MDE&fecha=2026-12-18` | Resultados con horarios, tarifas y estado del vuelo. |
| HU-02 | `GET /api/vuelos/V001/asientos` | Estado actual del mapa de asientos. |
| HU-02 | `POST /api/vuelos/V001/asientos/12A/bloqueos` | Bloqueo temporal si el servidor acepta el inicio del pago. |
| HU-03 | `POST /api/bloqueos/B001/confirmacion` | Código de reserva al confirmar con un bloqueo vigente y pago ficticio. |
| HU-04 | `GET /api/vuelos/V001/ocupacion` | Cantidades de asientos disponibles, bloqueados y ocupados. |
| HU-02 y HU-04 | `GET /api/vuelos/V001/eventos` | Flujo SSE con cambios confirmados de disponibilidad. |

Cuando una solicitud obtiene el bloqueo al pulsar **Iniciar pago**, el servidor podría responder con `201 Created` y estos datos.

```json
{
  "bloqueoId": "B001",
  "vueloId": "V001",
  "asientoId": "12A",
  "estado": "bloqueado",
  "venceEn": "2026-12-15T15:10:00Z"
}
```

Si otra sesión intenta iniciar el pago por el mismo asiento mientras sigue bloqueado, podría recibir esta respuesta `409 Conflict`.

```json
{
  "codigo": "ASIENTO_NO_DISPONIBLE",
  "asientoId": "12A",
  "estado": "bloqueado"
}
```

Este evento SSE comunicaría el cambio a las sesiones conectadas.

```text
event: asiento.actualizado
data: {"vueloId":"V001","asientoId":"12A","estado":"bloqueado"}
```

## Ejemplo del frontend

| Qué ocurre | Qué muestra el mapa |
| --- | --- |
| Una persona selecciona el asiento 12A. | Resalta su selección provisional. La disponibilidad compartida sigue intacta. |
| El servidor acepta el inicio del pago. | La persona que obtuvo el bloqueo puede continuar al pago. Las demás sesiones ven el asiento bloqueado. |
| Otra persona recibe un conflicto. | Su mapa muestra el asiento bloqueado y le pide que elija otro. |
| El bloqueo se libera. | El asiento vuelve a mostrarse disponible en las sesiones conectadas. |

El frontend aplica las respuestas de la API y los eventos SSE a su estado local con `useReducer`. En una prueba del mapa se puede partir del asiento disponible, seleccionar 12A de forma provisional y aplicar un evento de bloqueo para verificar la actualización. [Decisión de frontend](architecture.md#decisión-de-frontend)
