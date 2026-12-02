# Contrato inicial del entorno de pruebas

El entorno de pruebas conecta la suite a la aplicación cuando se implemente. Cada escenario debe emplear datos aislados de pruebas y devolver una URL local. El entorno inicial sirve una respuesta `501` para expresar que el comportamiento está pendiente.

## Entrada del adaptador

| Dato | Uso |
| --- | --- |
| `datos` | Vuelos y asientos de prueba que se cargan en un estado aislado por caso. V001 tiene tres asientos disponibles. |
| `ahora()` | Devuelve la hora de prueba en milisegundos. La consulta del tiempo de vencimiento debe usar este reloj. |
| `alRegistrarInicioDePago({ sesion, vueloId, asientoId })` | Observador opcional de prueba. Se notifica cuando la solicitud ya tiene su lugar en el orden de recepción y antes de guardar su bloqueo. El registro de la segunda debe poder notificarse mientras el procesamiento de la primera está pausado. |
| `inactividadMaximaMs` | Umbral de inactividad simulado, en milisegundos desde el inicio del bloqueo cuando la sesión permanece inactiva. `null` configura el escenario para usar solo el vencimiento de 10 minutos. |

## Salida del adaptador

| Método o propiedad | Uso |
| --- | --- |
| `url` | Dirección de la API y del frontend del escenario. |
| `cabecerasSesion(sesion)` | Cabeceras HTTP de la sesión A o B para llamadas desde las pruebas. |
| `opcionesNavegador(sesion)` | Opciones para abrir un contexto independiente de Chromium con la sesión correspondiente. |
| `procesarVencimientos()` | Procesa las liberaciones por vencimiento y, si se configuró un umbral en el escenario, las liberaciones por inactividad con el reloj de prueba. |
| `cambiarEstadoVuelo(id, estado)` | Produce un cambio de estado por la vía que también difunde el evento al cliente. |
| `leerBloqueosActivos(vueloId, asientoId)` | Lee de la base de pruebas los bloqueos vigentes con sus identificadores. |
| `leerReservasConfirmadas(vueloId, asientoId)` | Lee de la base de pruebas las reservas confirmadas con sus códigos. |
| `cerrar()` | Cierra conexiones, suscripciones, servidor y recursos de datos del escenario. |

Estos controles pertenecen al entorno de pruebas. El adaptador debe enlazarlos con las dependencias de la aplicación y las lecturas de PostgreSQL de pruebas. La interfaz pública ejercitada por la suite usa las rutas HTTP y SSE del mapa, las reservas y la ocupación.

## Convenciones de las pruebas

- Búsqueda, mapa y ocupación se abren en `/`, `/vuelos/V001` y `/vuelos/V001/ocupacion`. Las pruebas expresan la interacción mediante campos etiquetados y los selectores de prueba de vuelos, asientos y totales.
- Las consultas HTTP esperan listas o totales en JSON. El inicio de pago acepta `201` con `bloqueoId` o produce `409` con `ASIENTO_NO_DISPONIBLE`. Una confirmación exitosa devuelve `codigoReserva` y la suscripción del vuelo emite `asiento.actualizado`.
- El canal SSE debe enviar las cabeceras al abrirse para que la prueba pueda suscribirse antes de iniciar el pago.
- La sesión y la confirmación de pago ficticio usan datos de prueba. El contrato de autenticación y la regla de inactividad se cierran en su especificación.
