# Contrato HTTP y SSE del incremento

La [API de base](../../../contracts/http-sse.md) conserva sus contratos de búsqueda por código,
mapa y compra individual mientras la UI adopta el flujo nuevo. El acceso público de ocupación se
sustituye por el contrato administrativo protegido. Todos los cambios se sirven bajo el mismo origen.

## Búsqueda y cabina compartida

| Operación | Contrato |
| --- | --- |
| `GET /api/aeropuertos?q=&alcance=` | Opciones nacionales habilitadas como origen con código, nombre, ciudad servida y municipio. Con `alcance=todos`, también incluye aeropuertos habilitados únicamente como destino para las etiquetas del panel y del itinerario. Consulta vacía explora el catálogo. |
| `GET /api/aeropuertos/:codigo/destinos?q=` | Mismo formato, con destinos habilitados desde ese origen. La respuesta vacía tiene lista vacía. |
| `GET /api/vuelos?origen=&destino=&fecha=&pasajeros=` | Resultados del trayecto y fecha con salida, llegada, duración, tarifa COP, estado e indicación de si puede elegirse para el grupo. Campo pasajeros opcional para clientes existentes, valor por omisión 1. |
| `GET /api/vuelos/:vueloId/cabina` | Modelo cuando está registrado, distribución de cabina y plazas con fila, columna, código y estado. Usa el mismo inventario que la vista individual. Sin datos privados. |

Los códigos inválidos devuelven `400 ENTRADA_INVALIDA` con campo público. La elegibilidad temporal
continúa según FR-011. El cliente puede buscar el trayecto inverso para el regreso y la operación
de itinerario vuelve a comprobar el orden horario y la capacidad al avanzar.

## Itinerario, bloqueo y confirmación

Todas las operaciones de itinerario usan la sesión titular. Un identificador ajeno responde como
recurso no encontrado. La respuesta para conflicto de plaza incluye vuelo, asiento y estado
público, sin identidad de otra persona.

| Operación | Contrato |
| --- | --- |
| `POST /api/itinerarios` | Recibe tipo, ida, regreso opcional y cantidad. Devuelve ID y detalle del borrador propio tras validar tramos. |
| `GET /api/itinerarios/:id` | Estado del borrador propio, tramos y avances recuperables. Las respuestas de errores no exponen datos del pasajero. |
| `PATCH /api/itinerarios/:id` | Cambia tramos o cantidad en un borrador editable, conserva los datos compatibles e identifica las asignaciones provisionales invalidadas si el cliente las envía. Con un bloqueo vigente, responde con el contexto de pago para retomar o dejar que el bloqueo expire. |
| `PUT /api/itinerarios/:id/pasajeros` | Registra los pasajeros ficticios del titular. Valida cantidad y campos, con errores señalados por ordinal y campo. Si se repite una cédula después de recortar espacios, responde `400 DOCUMENTO_DUPLICADO` con los campos repetidos y conserva los datos guardados. Cada viaje valida sus propios documentos. Un borrador anterior con cédulas repetidas debe corregirse antes de iniciar el bloqueo agrupado. |
| `POST /api/itinerarios/:id/bloqueos` | Recibe asignaciones de pasajero, vuelo y plaza. `201` con resultado del conjunto y sus plazos, o `409` con las plazas en conflicto y cero altas del intento. |
| `GET /api/itinerarios/:id/pago` | Devuelve campos del resumen, total COP, plazos y estado vigente del conjunto. Permite retomar el pago en la misma sesión. |
| `POST /api/itinerarios/:id/pago/actividad` | Renueva inactividad del conjunto vigente. Recibe un cuerpo vacío y conserva el límite absoluto. |
| `POST /api/itinerarios/:id/pago/confirmacion` | Recibe solo `pagoFicticio: true`. `201` con código y boletos al confirmar el conjunto. Incluye `referencia` de seis dígitos para el viaje y cada asignación, además de los códigos previos de la API. Un reintento propio devuelve `200` con la misma confirmación. La falta de vigencia o elegibilidad produce `409` y cero boletos nuevos. |
| `POST /api/itinerarios/:id/reanudar` | La sesión titular puede retomar un bloqueo vencido si los tramos siguen elegibles y los datos temporales conservan su vigencia. Devuelve `200` con un nuevo borrador, los pasajeros y ninguna plaza retenida. Reintentar devuelve el mismo borrador retomado. El itinerario vencido conserva su estado y sus operaciones de pago se rechazan. |
| `GET /api/itinerarios/:id/pago/confirmacion` | Recupera el código y los boletos ya emitidos para la sesión compradora titular. |

Los importes de vuelos y asientos son devueltos por el servidor. La UI muestra la suma del
resumen. Los campos de tarjeta permanecen en el formulario. El flujo individual y el agrupado
comparten la admisión por orden de llegada y los invariantes del inventario.

## Administración

| Operación | Contrato |
| --- | --- |
| `POST /api/admin/sesion` | Verifica usuario y credencial de cuenta habilitada, emite sesión de administración. Los intentos inválidos devuelven un error genérico. |
| `GET /api/admin/sesion` | Devuelve estado de la sesión o `401` si falta, venció o se revocó. |
| `DELETE /api/admin/sesion` | Revoca la sesión, retira su cookie y termina las suscripciones administrativas asociadas. |
| `GET /api/admin/vuelos` | Lista los vuelos nacionales elegibles con código, ruta y salida. |
| `GET /api/admin/vuelos/:vueloId/ocupacion` | Devuelve una instantánea con vuelo, cabina, plazas, totales y momento de lectura. Cuenta solo plazas del vuelo. |
| `GET /api/admin/vuelos/:vueloId/eventos` | Canal SSE protegido para invalidar la instantánea del vuelo activo. Extinción de sesión cierra el canal. |

Las vistas privadas, enlaces directos, consultas y streams comprueban sesión administrativa.
La cookie de compra no autoriza estas rutas. La cookie administrativa usa `HttpOnly` y
`SameSite=Lax`, además de `Secure` en HTTPS. El servidor comprueba que la sesión siga vigente y
que no haya sido revocada. El ingreso y el cierre de sesión validan su origen. Las respuestas y
eventos administrativos omiten titulares, pasajeros, códigos de boleto, credenciales y pagos.

## Reconexión y alcance de eventos

Emitir después de confirmar la transacción. El evento contiene como máximo identificador de vuelo,
código de asiento y estado para la transición de una plaza. Una instantánea posterior a la apertura
o reconexión recupera cambios perdidos. Si llega un evento mientras hay una lectura en curso, se
vuelve a invalidar la instantánea. Cambiar de vuelo cancela la suscripción previa y descarta las
lecturas atrasadas. Expiración y cierre de sesión producen salida del panel en lugar de reconexiones
indefinidas.

La búsqueda puede volver a consultar la capacidad al recibir `capacidad.actualizada` en el canal
general. Este evento incluye únicamente el identificador del vuelo.
