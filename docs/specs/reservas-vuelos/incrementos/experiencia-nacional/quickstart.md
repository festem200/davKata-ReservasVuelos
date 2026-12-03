# Guía de validación del incremento

## Datos validados para desarrollo

Desde la raíz del repositorio, ejecutar con Node 24:

```bash
node --test docs/specs/reservas-vuelos/incrementos/experiencia-nacional/fixtures/colombia.test.mjs
```

El archivo [colombia.json](fixtures/colombia.json) incluye cuatro aeropuertos, ocho trayectos, dos
cabinas, diez salidas simuladas, dos pasajeros ficticios, un reloj fijo y asignaciones esperadas.
Esta prueba verifica los datos y las precondiciones. La carga en el adaptador, las migraciones y
las pruebas sobre la aplicación se ejecutan durante las [tareas](tasks.md).

Para la demostración de diciembre, ejecutar `npm run demo:seed -- 2026-12` en una base
exclusiva de demo. La carga inicial genera 744 salidas con la configuración Airbus A320 de
180 plazas. Validar del 1 al 31 con un reloj de prueba anterior a las
salidas. Usar una fecha futura respecto al día de la sustentación cuando se ensaye con el
reloj normal. El caso sin salidas de la tabla usa el fixture en un entorno aislado.

Para trabajar este incremento con Spec Kit, usar como directorio de feature
`docs/specs/reservas-vuelos/incrementos/experiencia-nacional`. La resolución se puede verificar
sin cambiar el directorio de feature activo de la kata:

```bash
SPECIFY_FEATURE_DIRECTORY=docs/specs/reservas-vuelos/incrementos/experiencia-nacional \
  SPECIFY_FEATURE_NO_PERSIST=1 .specify/scripts/bash/check-prerequisites.sh --json --require-spec --require-tasks
```

## Escenarios de aceptación para la implementación

| Caso | Datos y acciones | Resultado observable |
| --- | --- | --- |
| Búsqueda nacional y cambio de origen | Escribir Bogotá a mano y buscar también por BOG. Elegir Cali y cambiar el origen a MDE. Repetir con Cartagena. | El Dorado aparece en las sugerencias. Cali se invalida al cambiar a MDE. Cartagena se conserva. Con teclado y en teléfono, se puede elegir otra opción y buscar. |
| Distribución del buscador y la cabina | Revisar solo ida e ida y regreso a 320, 375, 600, 768, 1024, 1280, 1440 y 1920 píxeles. Abrir la cabina de seis columnas a 320 píxeles. | Los controles quedan dentro del formulario y no se superponen. Se crean filas cuando falta espacio. La cabina compacta las plazas y conserva filas, pasillo y códigos. |
| Calendario mensual para la sustentación | Cargar la demo en una base de pruebas. Buscar para dos pasajeros en los ocho trayectos, cada día del 1 al 31 de diciembre de 2026, con el reloj anterior a la primera salida. Elegir un vuelo del 31 en el navegador. Adelantar el reloj hasta después de la primera salida de ese día y repetir la consulta. | Las 248 búsquedas iniciales ofrecen al menos tres salidas a distintas horas. El vuelo elegido permite continuar. Al avanzar el reloj, desaparecen las salidas pasadas y se conservan las futuras que sigan siendo elegibles. |
| Regresos de Cali y Cartagena | Buscar Bogotá a Cali y Medellín a Cartagena con ida el 15 y regreso el 17 de diciembre. Elegir un horario para cada tramo. | Los resultados de regreso muestran Cali a Bogotá y Cartagena a Medellín, respectivamente. Es posible pasar a Pasajeros y ver los dos vuelos elegidos. |
| Ruta válida sin salidas | Buscar BOG a MDE el 16 de diciembre con el reloj del fixture. | Mensaje de sin salidas para esa fecha y filtros conservados. Una ruta inexistente o un código no seleccionado requieren corregir campos, con mensaje distinto. |
| Solo ida y regreso | Elegir el vuelo DEMO-BM-01. Comparar DEMO-MB-00 y DEMO-MB-01 como regreso en sus fechas. | Solo ida continúa a pasajeros. El regreso temprano no es seleccionable. Con los tramos aptos se pasa a los datos de pasajeros. |
| Pasajeros, cabina y total | Completar P1 y P2 con los datos ficticios. Seleccionar 12A y 12B de ida y 2A y 2B de regreso. | Cada paso mantiene sus asignaciones. El total del fixture es COP 850.000 sin cargos de asiento. El éxito muestra dos boletos y cuatro plazas con un código de confirmación. |
| Carrera por plazas | Competir por 12A y pedir además 12F en el intento que pierde. Repetir invirtiendo la llegada y comparar una solicitud individual con una agrupada. | La primera válida prevalece. El intento que pierde no bloquea 12F ni publica una transición para ella. Las vistas muestran el estado de su vuelo. |
| Vigencia y reintento | Con reloj inyectado, cruzar 3 minutos sin edición o 10 desde la concesión. Reabrir otra pestaña y repetir una confirmación válida. | Los plazos originales se conservan. El conjunto vencido no produce reservas. Reintentar un éxito devuelve la misma confirmación y no duplica boletos. |
| Panel protegido y mapa en vivo | Abrir enlace directo con y sin sesión administrativa. Desde otro contexto, bloquear, liberar y ocupar 12A. Después desconectar, realizar otra transición, reconectar y cambiar a DEMO-MB-01. | La sesión de compra no ve datos administrativos. El mapa señala la plaza exacta, los totales coinciden y al reconectar se recupera el estado vigente. No se mezclan las dos cabinas. |
| Cierre de sesión y datos privados | Con SSE administrativo abierto, cerrar sesión y probar el enlace y el canal. Revisar cuerpos y eventos públicos. | El canal termina y las lecturas se bloquean. Pasajeros, tarjetas y credenciales no forman parte de los datos públicos. |
| Recarga de demo y compatibilidad | Cargar el mismo período dos veces sobre un esquema con un vuelo, una reserva y un bloqueo anteriores. | El vuelo administrado por la demo muestra 180 plazas tras la ampliación. Los identificadores, estados, reservas y bloqueos permanecen. La segunda carga conserva el número de vuelos y de plazas. |
| Airbus A320 en el navegador | Buscar un vuelo de la demo, abrir su cabina y recorrer el mapa hasta seleccionar 30F. | El mapa muestra el modelo, 30 filas, 180 plazas y pasillo central. Se puede llegar a la última fila desplazando el mapa, también con el teclado. El resumen cambia a 30F. |

## Pruebas de la aplicación

Estas pruebas se ejecutan con el entorno aislado de [la kata](../../quickstart.md). Cada historia
primero reproduce el fallo de su contrato y luego vuelve a correr en verde junto con la regresión:

```bash
npm run typecheck
npm test
npm run test:e2e
```

Preparar la sesión administrativa de la demo con `npm run demo:admin -- operador-demo`
y la credencial definida en `DEMO_ADMIN_PASSWORD`. La compra y el panel se comprueban en
contextos independientes del navegador. Usar únicamente los pasajeros del fixture y una base
de desarrollo o de pruebas separada de los datos de una demo viva.
