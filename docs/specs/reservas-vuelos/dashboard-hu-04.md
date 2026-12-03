# HU-04 Panel de ocupación de vuelos

La primera entrega permite elegir un vuelo y consultar cuántos asientos están disponibles, bloqueados y ocupados. El panel es de consulta. El acceso con credenciales, el registro de aviones y la identificación de compradores quedan para historias futuras si se aprueban.

## Estructura de la pantalla

La referencia de DariExpress se limita a la organización del panel en navegación lateral, encabezado, tarjetas de indicadores y listados operativos. El diseño visual, el contenido y los recursos del panel serán propios de la kata.

| Zona | Qué verá la persona |
| --- | --- |
| Navegación | Acceso al panel de ocupación desde la sección de operación. En pantallas pequeñas, el acceso debe seguir disponible sin depender de una barra lateral. |
| Encabezado | Título del panel e identificación del vuelo consultado. |
| Lista de vuelos | Identificador, origen, destino y salida de cada vuelo. La selección actual se distingue y puede cambiarse con teclado o puntero. |
| Resumen del vuelo | Tres tarjetas con el número de asientos disponibles, bloqueados y ocupados. Cada una tiene un rótulo además del color. |

## Recorrido y estados

1. La persona abre el panel y ve los vuelos que puede consultar. La lista contempla carga, ausencia de resultados y error con opción de reintentar.
2. Elige un vuelo cuya salida aún no ha pasado y ve sus tres totales. La ruta `/vuelos/:vueloId/ocupacion` permite abrir el detalle directamente. Si la fecha y la hora de salida ya pasaron al abrirlo, el panel pide elegir otro vuelo. [Regla funcional](spec.md#hu-04-consultar-la-ocupación-del-vuelo)
3. Si un cliente inicia el pago y el servidor acepta el bloqueo, la vista muestra un asiento disponible menos y uno bloqueado más. Si vence o se libera por inactividad, se invierte el cambio. Si se confirma la reserva, baja el total de bloqueados y sube el de ocupados.
4. Si se pierde la conexión, la vista indica que muestra el último dato recibido. Al reconectar, solicita los totales del vuelo activo para recuperar los cambios que ocurrieron durante la interrupción. Si la persona cambia de vuelo, el panel deja de aplicar respuestas y eventos del vuelo anterior.

## Datos y contratos

| Necesidad | Estado de la especificación |
| --- | --- |
| Listar los vuelos consultables | `GET /api/vuelos/consultables` lista los vuelos elegibles para el panel. Al elegir uno se muestra su resumen de ocupación. [Contrato HTTP](contracts/http-sse.md#lecturas-y-búsqueda) |
| Leer los tres totales del vuelo activo | `GET /api/vuelos/:vueloId/ocupacion` devuelve `disponibles`, `bloqueados` y `ocupados` según los ejemplos y pruebas actuales. |
| Detectar un cambio en el vuelo activo | `GET /api/vuelos/:vueloId/eventos` entrega `asiento.actualizado` con `vueloId`, `asientoId` y `estado`. La propuesta es usar el evento como aviso para volver a consultar los totales del servidor. Así, recibir el mismo evento dos veces no modifica dos veces los conteos. |

## Cobertura TDD

Los casos HU-04.1 a HU-04.3 prueban los conteos después de un bloqueo, una liberación o una confirmación. HU-04.4 abre directamente el detalle de `V001` y verifica que esos cambios aparecen sin recargar. Son pruebas de la fase roja de la kata.

Antes de implementar la nueva navegación, se añadirán pruebas para abrir el panel y elegir un vuelo, cambiar a otro sin mezclar sus datos y mantener identificado el vuelo al abrir su enlace directo. También se cubrirán la lista vacía, el reintento ante error y la recuperación de los totales después de una desconexión. La prueba de reconexión debe incluir un cambio ocurrido durante el corte.

Para verificar la elegibilidad, preparar un vuelo de hoy que ya salió y otro posterior al momento de prueba. Solo el segundo debe poder consultarse. El acceso directo al primero pide elegir otro vuelo.

[Historia HU-04](https://github.com/festem200/davKata-ReservasVuelos/issues/14) · [Vista en tiempo real](https://github.com/festem200/davKata-ReservasVuelos/issues/33) · [Ejemplos de API y eventos](../../ejemplos-integracion.md) · [Plan TDD](plan-tdd.md#casos-de-prueba-por-historia)
