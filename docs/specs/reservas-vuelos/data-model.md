# Modelo de datos de reservas de vuelos

Diseño lógico para las cuatro historias. Las reglas de negocio se toman de la [especificación](spec.md) y las decisiones de persistencia de la [investigación](research.md).

## Entidades y relaciones

![Modelo lógico propuesto de PostgreSQL. Aeropuerto, Vuelo, Asiento de vuelo, Bloqueo y Reserva con sus claves y cardinalidades.](../../diagrams/diagrama-bd.png)

[Fuente editable en draw.io](../../diagrams/diagrama-bd.drawio) · [Ver los tres diagramas](../../diagrams/README.md)

| Entidad | Campos relevantes | Relaciones e invariantes |
| --- | --- | --- |
| Aeropuerto | `codigo`, `zonaHoraria` | Código único como `BOG`. La zona es un identificador IANA del aeropuerto, como `America/Bogota`. |
| Vuelo | `vueloId`, `origen`, `destino`, `salida`, `llegada`, `montoTarifa`, `moneda`, `estado` | Origen y destino referencian aeropuertos. `salida` y `llegada` son `timestamptz`. La tarifa es un decimal sin valores negativos y se entrega con su moneda. Los estados de la vista son `programado`, `retrasado`, `cancelado` y `agotado`. |
| Asiento de vuelo | `vueloId`, `asientoId` | Clave compuesta del inventario. La fila se usa para serializar las transiciones del asiento. El estado público se obtiene del bloqueo vigente y la reserva, sin un segundo estado de inventario que pueda desincronizarse. |
| Bloqueo | `bloqueoId`, `vueloId`, `asientoId`, `sesionTitularId`, `concedidoEn`, `venceEn`, `ultimaEdicionEn`, `venceInactividadEn`, `estado`, `finalizadoEn` | Identificador único y referencia al asiento mediante la clave compuesta. Estados persistidos `activo`, `liberado` y `consumido`. Un índice único parcial sobre la clave del asiento permite como máximo un bloqueo en estado persistido `activo`. |
| Reserva | `codigoReserva`, `bloqueoId`, `vueloId`, `asientoId`, `confirmadaEn` | Código público único. Unicidad por asiento del vuelo y por bloqueo consumido. La referencia al bloqueo corresponde al mismo asiento. El boleto se construye a partir de la reserva y los datos del vuelo. |

La sesión titular es un identificador aleatorio firmado en una cookie de mismo origen. Su referencia queda en el bloqueo. Las pestañas y recargas conservan la identidad mientras exista la misma sesión del navegador. Los valores de tarjeta de la simulación quedan en el formulario. La base registra la reserva, su bloqueo y sus plazos.

## Fechas y vigencia

- El día de búsqueda es una fecha local en la zona horaria del aeropuerto de origen. La fecha local se obtiene de `salida`, y «hoy» se obtiene del reloj del servidor en esa misma zona. La salida es elegible mientras el instante de salida sea mayor o igual al momento verificado. La confirmación vuelve a verificar esa condición.
- En el bloqueo, `venceEn` es el instante absoluto de concesión más 10 minutos. `ultimaEdicionEn` comienza en la concesión y avanza con una edición de la sesión titular que aún tiene el bloqueo vigente. `venceInactividadEn` es ese instante más 3 minutos. Ambos campos de plazo son instantes `timestamptz`.
- El vencimiento efectivo es el menor de ambos plazos. El bloqueo solo es utilizable antes de ese instante. La lectura del reloj para editar o confirmar ocurre tras adquirir el bloqueo de fila del asiento. Abrir una pestaña, recargar o leer el bloqueo conserva los plazos.
- El adaptador de pruebas usa el reloj y el umbral suministrados por el escenario. Con `inactividadMaximaMs: null`, el plazo efectivo de ese escenario es el absoluto. La aplicación usa los 3 minutos aprobados para la demo.

## Transiciones del inventario

| Estado efectivo | Operación y condición | Estado resultante |
| --- | --- | --- |
| Disponible | La persona selecciona el asiento en su mapa. | Disponible. La selección vive en la interfaz de esa sesión. |
| Disponible | La primera solicitud válida obtiene turno, toma la fila y concede el bloqueo. | Bloqueado. Se registra el identificador y se inician los plazos. |
| Bloqueado | La titular edita el formulario y el bloqueo sigue vigente al verificar. | Bloqueado. Se actualiza solo el plazo de inactividad. |
| Bloqueado | Se alcanza uno de los plazos y el identificador sigue siendo el del bloqueo pendiente del asiento. | Disponible. Ese bloqueo pasa a `liberado`. |
| Bloqueado | El servidor verifica a la sesión titular antes de que venza el bloqueo, con pago ficticio válido y salida elegible. | Ocupado. La misma transacción crea la reserva y deja el bloqueo `consumido`. |

Una reserva confirmada determina `ocupado`. En su ausencia, un bloqueo activo antes de su plazo efectivo determina `bloqueado`. En los demás casos el asiento está `disponible`. El panel agrupa esos tres estados en una lectura consistente con un único valor del reloj. Un bloqueo pendiente cuyo plazo ya pasó puede aparecer como disponible antes de que se registre su liberación. Antes de conceder un nuevo bloqueo, se reconcilia el anterior bajo la misma fila de inventario.

El proceso de vencimiento carga los plazos persistidos al iniciar y reprograma la siguiente revisión tras cada cambio de plazo. Al procesar una liberación comprueba el identificador y la vigencia dentro de la transacción. Una ejecución atrasada no afecta un bloqueo de otro identificador ni una reserva confirmada. Los eventos reflejan transiciones confirmadas, después del commit. [Contrato de eventos](contracts/http-sse.md#eventos-y-reconexión)
