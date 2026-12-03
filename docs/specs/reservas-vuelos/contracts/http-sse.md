# Contrato HTTP y SSE de reservas

Este es el contrato de la primera entrega. Las operaciones de catálogo, itinerarios y acceso
administrativo quedan en el [contrato HTTP y SSE de experiencia nacional](../incrementos/experiencia-nacional/contracts/http-sse.md).

La interfaz sirve las vistas y `/api` bajo el mismo origen. Los nombres existentes del [contrato de HU-02](../contrato-hu-02.md), los [ejemplos](../../../ejemplos-integracion.md) y la suite se conservan. Las rutas de reanudación, actividad y consulta del panel completan la interfaz para FR-006, FR-010 y FR-012.

## Lecturas y búsqueda

| Operación | Entrada | Respuesta `200` |
| --- | --- | --- |
| `GET /api/vuelos` | Consulta obligatoria `origen`, `destino`, `fecha` en `YYYY-MM-DD` del aeropuerto de origen. | Lista JSON de vuelos coincidentes, vacía si no hay coincidencias. Cada vuelo contiene `id`, `origen`, `destino`, `fecha`, `salida`, `llegada`, `tarifa` con `monto` y `moneda`, y `estado`. Incluir `zonaHorariaOrigen` para mostrar el calendario de salida. |
| `GET /api/vuelos/consultables` | Consulta del panel. | Lista JSON con la misma forma del vuelo. Aplica la elegibilidad temporal de FR-011. |
| `GET /api/vuelos/{vueloId}/asientos` | Identificador de vuelo. | Lista JSON con `vueloId`, `asientoId` y `estado` (`disponible`, `bloqueado`, `ocupado`). |
| `GET /api/vuelos/{vueloId}/ocupacion` | Identificador de vuelo. | Objeto con los tres enteros `disponibles`, `bloqueados` y `ocupados`, en una sola lectura del inventario. |

`salida` y `llegada` se entregan como instantes ISO 8601 en UTC. `fecha` corresponde al día de salida en el origen. `estado` de vuelo usa `programado`, `retrasado`, `cancelado` y `agotado`. La consulta vuelve a incluir un vuelo cuyo estado cambió si sigue coincidiendo con los filtros y la condición temporal, para que la lista pueda mostrar el cambio sin recargarse. Una fecha pasada en el origen se rechaza con `400 FECHA_PASADA`. Al consultar un vuelo específico que ya salió, se devuelve `409 VUELO_YA_SALIO`.

## Bloqueo, continuación y confirmación

El servidor asigna la cookie de sesión al abrir el flujo web. Una llamada de escritura requiere esa sesión de mismo origen y verifica `Origin` cuando el cliente proporciona la cabecera. La titularidad se verifica en el servidor; las ediciones no llevan datos de tarjeta. Las lecturas del pago son privadas para la sesión titular y se sirven con `Cache-Control: no-store`.

| Operación | Entrada | Éxito |
| --- | --- | --- |
| `POST /api/vuelos/{vueloId}/asientos/{asientoId}/bloqueos` | Identificadores de vuelo y asiento. Sesión del comprador. Sin cuerpo. | `201` con `bloqueoId`, `vueloId`, `asientoId`, `estado: "bloqueado"` y `venceEn`. `venceEn` conserva el vencimiento absoluto UTC de la concesión. La API añade `venceInactividadEn` para mostrar el plazo de inactividad. |
| `GET /api/bloqueos/{bloqueoId}` | Identificador y sesión titular. | `200` con `bloqueoId`, `vueloId`, `asientoId`, `estado`, `venceEn` y `venceInactividadEn` si el bloqueo está vigente. Permite rehidratar el formulario tras recargar o abrir otra pestaña. |
| `POST /api/bloqueos/{bloqueoId}/actividad` | Identificador y sesión titular. Sin valores de formulario. La interfaz llama al editar un campo. | `200` con `venceEn` y `venceInactividadEn` después de registrar la edición de un bloqueo vigente. |
| `POST /api/bloqueos/{bloqueoId}/confirmacion` | Identificador, sesión titular y JSON `{ "pagoFicticio": true }`. | `201` con `codigoReserva`, `referencia` de seis dígitos, `vueloId`, `asientoId` y `estado: "ocupado"`. Estos datos y los del vuelo permiten mostrar el boleto en la aplicación. |

`venceInactividadEn` es un instante ISO 8601 en UTC o `null` cuando el adaptador de prueba aísla el vencimiento absoluto. La confirmación verifica la hora de salida y los dos plazos al tramitar la transacción. Si la salida es anterior a ese instante o el bloqueo ya venció, el intento genera una respuesta de conflicto. Una segunda confirmación del bloqueo consumido no genera otra reserva.

## Respuestas de error

| Estado y código público | Condición | Orientación para la vista |
| --- | --- | --- |
| `400 ENTRADA_INVALIDA` | Filtros, identificadores o cuerpo inválidos. | Indicar qué entrada se debe corregir. |
| `400 FECHA_PASADA` | La fecha de consulta precede al día actual en el origen. | Indicar que se elija el día actual del origen o uno posterior. |
| `403 SESION_REQUERIDA` | Una escritura de inicio de pago llega sin sesión válida o el origen se rechaza. | Volver al flujo de reserva para establecer una sesión. |
| `404 RECURSO_NO_ENCONTRADO` | El recurso no existe o la sesión no es titular del bloqueo solicitado. | Si el bloqueo no se puede abrir, regresar al mapa. La respuesta conserva el mismo formato para ambos casos. |
| `409 ASIENTO_NO_DISPONIBLE` | Compite por un asiento bloqueado u ocupado. Incluye `asientoId` y el `estado` vigente, tal como exige la suite. | Actualizar el mapa y pedir elegir otro asiento. |
| `409 BLOQUEO_NO_VIGENTE` | El titular intenta continuar, editar o confirmar un bloqueo vencido, liberado o consumido. Incluye `vueloId` del bloqueo del titular para volver al mapa. | Mostrar que el bloqueo terminó y volver al mapa. |
| `409 VUELO_YA_SALIO` | La salida pasó al consultar, elegir, iniciar pago o confirmar. | Mostrar el motivo y pedir elegir otro vuelo. |
| `500 ERROR_INTERNO` | Falla inesperada. | Mostrar un mensaje genérico de la aplicación. |

La respuesta JSON incluye `codigo` y un `mensaje` público seguro. Los errores de validación pueden incluir los nombres de los campos afectados. Las trazas y los detalles de infraestructura pertenecen únicamente al diagnóstico interno. La interfaz decide el texto visible por `codigo` y, en el conflicto de asiento, por `estado`. [Constitución de la kata](../../../../.specify/memory/constitution.md#vi-validar-entradas-y-traducir-errores-para-el-usuario)

## Eventos y reconexión

| Canal | Evento | Datos |
| --- | --- | --- |
| `GET /api/vuelos/{vueloId}/eventos` | `asiento.actualizado` | JSON `vueloId`, `asientoId`, `estado`. Mapa y panel se actualizan tras la transición confirmada. |
| `GET /api/vuelos/eventos` | `vuelo.actualizado` | JSON `vueloId`, `estado`. Actualiza la búsqueda con los filtros vigentes. |

Las rutas literales de vuelos se resuelven antes de las rutas parametrizadas. El canal registra la conexión para recibir eventos antes de enviar las cabeceras `200` y `Content-Type: text/event-stream`. Los comentarios periódicos mantienen la conexión abierta. Los eventos se emiten después del commit y contienen solo campos públicos. Búsqueda, mapa y panel recuperan su lectura vigente por HTTP al abrir o reconectar el canal. Si una señal llega durante esa lectura, el cliente vuelve a consultar al terminar. Cambiar de vuelo o consulta invalida respuestas de la vista anterior. [Contrato de vistas](ui.md#sincronización-de-las-vistas) · [EventSource](https://html.spec.whatwg.org/multipage/server-sent-events.html)
