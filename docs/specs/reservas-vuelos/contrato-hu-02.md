# Contrato del mapa y del inicio de pago

Este contrato fija la interfaz del primer incremento de HU-02 a partir de la [especificación funcional](spec.md#hu-02-seleccionar-y-bloquear-un-asiento) y las [pruebas en fase roja](plan-tdd.md). El primer resultado verificable es que dos sesiones compitan por el mismo asiento y solo la primera solicitud válida obtenga el bloqueo.

## Lectura del mapa y selección

`GET /api/vuelos/{vueloId}/asientos` devuelve `200` con una lista JSON. Cada entrada incluye `vueloId`, `asientoId` y `estado`, con uno de los valores `disponible`, `bloqueado` u `ocupado`. Para HU-02.3, el vuelo de prueba `V001` tiene el asiento `12A` disponible al abrir el escenario.

Elegir el asiento en React solo cambia la selección de esa sesión. El backend cambia la disponibilidad cuando acepta el inicio del pago.

## Inicio de pago y conflicto

El cliente envía `POST /api/vuelos/{vueloId}/asientos/{asientoId}/bloqueos` al pulsar **Iniciar pago**. La sesión que obtiene el bloqueo es su titular y puede continuar tras recargar o desde otra pestaña de la misma sesión. La cookie de mismo origen y la lectura privada del bloqueo se detallan en el [contrato de pago](contracts/http-sse.md#bloqueo-continuación-y-confirmación).

| Resultado | Respuesta esperada |
| --- | --- |
| El asiento está disponible y el servidor concede el bloqueo. | `201 Created` con `bloqueoId`, `vueloId`, `asientoId`, `estado: bloqueado` y `venceEn` en UTC. El plazo comienza al conceder el bloqueo. |
| El asiento ya está bloqueado u ocupado. | `409 Conflict` con `codigo: ASIENTO_NO_DISPONIBLE`, `asientoId` y el `estado` vigente. El mapa usa ese estado y pide al usuario que elija otro asiento. |

El servidor registra el orden de recepción por vuelo y asiento antes de procesar las solicitudes. La comprobación de disponibilidad y la creación del bloqueo ocurren en una sola operación de persistencia. Mientras se procesa la primera solicitud, la siguiente puede quedar registrada en el orden de recepción y espera su turno para comprobar el estado. La prueba pausa la primera después de registrarla, deja entrar a la segunda y comprueba el `201`, el `409` y el único bloqueo persistido. Repite el escenario en el orden inverso.

## Evento del mapa y vencimiento

`GET /api/vuelos/{vueloId}/eventos` abre un canal SSE. Al confirmarse el cambio en PostgreSQL, el servidor publica `asiento.actualizado` con `vueloId`, `asientoId` y `estado`. El navegador actualiza el mapa al recibir ese evento. El identificador del bloqueo se entrega en la respuesta al comprador.

Si la reserva sigue sin confirmar, se libera el bloqueo al llegar a 10 minutos desde su concesión o a 3 minutos sin que el titular edite el formulario de pago, lo que ocurra primero. Editar un campo reinicia el contador de inactividad y el vencimiento absoluto mantiene su plazo. La liberación comunica el estado `disponible`. [Regla funcional de inactividad](spec.md#hu-02-seleccionar-y-bloquear-un-asiento)

Si el servidor verifica una confirmación al cumplirse uno de esos plazos o después, el bloqueo ya venció y la operación se rechaza, aunque la solicitud se haya recibido antes. [Regla de confirmación](spec.md#hu-03-confirmar-una-reserva)

El plan define el aviso de edición sin valores del formulario y la recuperación del estado vigente al reconectar. La prueba de prioridad usa dos sesiones de prueba y se puede llevar a verde con la lectura inicial, el inicio de pago y la persistencia del bloqueo. [Contrato de pago](contracts/http-sse.md#bloqueo-continuación-y-confirmación) · [Reconexión](contracts/ui.md#sincronización-de-las-vistas)
