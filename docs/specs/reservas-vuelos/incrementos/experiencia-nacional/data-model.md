# Modelo de datos del incremento

El [modelo del primer incremento](../../data-model.md) sigue describiendo las filas existentes.
El diseño añade relaciones sin reasignar las claves de aeropuerto, vuelo, asiento, bloqueo o reserva.

## Entidades y relaciones

| Entidad | Campos del incremento | Restricciones |
| --- | --- | --- |
| Aeropuerto | `codigo`, `nombre`, `ciudadServida`, `municipio`, `pais`, `zonaHoraria` | El código identifica un aeropuerto concreto. País CO para el catálogo. El municipio puede diferir de la ciudad que sirve. Los códigos vigentes conservan su identidad. |
| RutaNacional | `origen`, `destino`, `fuente` | Par dirigido único de aeropuertos nacionales distintos. La referencia incluye conjunto, licencia, fecha de consulta y criterio. Un par habilitado no implica que haya vuelos todos los días. |
| ConfiguracionCabina | `id`, `modelo` opcional, `filas`, `columnas`, `pasillos` | Versión inmutable una vez asignada. Filas numéricas ordenadas y columnas distinguibles. Los pasillos son posiciones vacías. |
| Vuelo | `configuracionCabinaId` y atributos vigentes | Puede conservar un inventario previo sin configuración asignada. Para ese caso la vista solo dibuja plazas que existen. |
| AsientoVuelo | `vueloId`, `asientoId`, `fila`, `columna` | Mantiene la clave por vuelo y plaza. Las posiciones visibles corresponden a filas de inventario de ese vuelo. Las etiquetas de pasajero nunca forman parte del asiento compartido. |
| Itinerario | `id`, `sesionTitularId`, `tipo`, `idaId`, `regresoId`, `cantidadPasajeros`, `estado` | Solo ida exige un tramo. Ida y regreso exige dos vuelos distintos con ruta inversa y regreso posterior a la llegada. Cantidad entera positiva y cubierta por ambos inventarios. El borrador pertenece a una sesión compradora. |
| Pasajero | `itinerarioId`, `orden`, `nombre`, `apellidos`, `documentoDemo`, `correoDemo`, `telefonoDemo` | Orden único en el itinerario. Nombre y apellidos no vacíos. Cédula como texto de dígitos para conservar ceros. Correo con forma de dirección. Teléfono con dígitos y prefijo internacional opcional. Se valida el formato y la cantidad de viajeros antes de pasar a asientos. |
| ConjuntoBloqueo | `id`, `itinerarioId`, `sesionTitularId`, `concedidoEn`, `venceEn`, `ultimaEdicionEn`, `estado` | Un conjunto vigente por itinerario. Su dueño, reloj y plazos son comunes a sus plazas. Cada elemento referencia un bloqueo individual preexistente en el modelo. |
| Asignacion | `itinerarioId`, `pasajeroOrden`, `vueloId`, `asientoId`, `bloqueoId` | Una plaza por pasajero y tramo al iniciar el pago, y una sola asignación por plaza dentro del itinerario. El pasajero, el vuelo y la plaza deben pertenecer al conjunto correcto. |
| ConfirmacionViaje | `itinerarioId`, `codigoConfirmacion`, `referencia`, `totalCOP`, `confirmadaEn` | Una confirmación por itinerario y código interno único. La `referencia` visible es texto de seis dígitos y comparte secuencia con las referencias de reserva. Se vincula con las reservas individuales por asiento y los boletos por pasajero. Los códigos previos de reserva siguen siendo válidos. |
| Reserva | `referencia` y atributos vigentes | Referencia pública de seis dígitos. La migración asigna una referencia a cada reserva existente y conserva su clave y relaciones. |
| Administrador | `id`, `usuario`, `hashCredencial`, `habilitado` | Usuario único y credencial derivada con sal. Cuenta de ambiente aprovisionada fuera del registro público. |
| SesionAdmin | `tokenHash`, `administradorId`, `venceEn`, `revocadaEn` | Token opaco con hash en almacenamiento. Para autorizar exige administrador habilitado, no revocación y tiempo anterior al vencimiento. Independiente de la sesión compradora. |

## Transiciones de viaje

- **Borrador.** Guarda tramos, pasajeros y elecciones compatibles del titular. La elección de plaza
  no cambia el inventario. Cambio de tramo o viajeros invalida solo asignaciones incompatibles.
- **Bloqueado.** Inscribir cada intento antes de esperar consultas. La cola admite también el
  endpoint individual. En la transacción, tomar filas por `(vueloId, asientoId)` en orden,
  releer estado y tomar un único instante tras esas lecturas. Si algo no es elegible, revertir
  todo el intento. Al conceder, iniciar los dos plazos compartidos.
- **Vencido.** A los 3 minutos sin edición de pago o a los 10 desde concesión, el conjunto deja de
  ser vigente. Liberar solo los miembros identificados del conjunto, sin afectar bloqueos que los
  hayan sustituido. Conservar los plazos al recuperar el contexto tras un reinicio.
- **Confirmado.** Verificar titular, plazos y salida de cada tramo después de adquirir filas.
  Confirmar todas las reservas en una transacción. Devolver la confirmación existente ante un
  reintento del titular. Emitir cambios de inventario después del commit.

## Migración y privacidad

Crear datos nuevos por migraciones aditivas. El cargador de demo actualiza metadatos faltantes y
usa claves estables por período, vuelo y asiento. Conserva configuraciones asignadas e inventario
de vuelos ajenos al calendario administrado. Al actualizar ese calendario a `A320-180`, añade
los códigos de plaza faltantes de la nueva configuración y conserva las claves, bloqueos y reservas
de las plazas ya presentes. Otra carga de la misma versión no agrega plazas.

El borrador es privado y temporal. Al vencer el bloqueo de plazas se conserva el borrador durante
el plazo temporal de reanudación. La sesión titular puede volver a elegir plazas si los tramos
siguen elegibles. Al vencer o descartar el borrador se eliminan sus datos temporales de
pasajeros cuando no hay confirmación. La confirmación conserva solo los datos del viajero
necesarios para componer el boleto. Los campos de tarjeta quedan en la vista. SSE, los datos del
panel y los registros de diagnóstico excluyen identidad de pasajeros, credenciales y pago.
