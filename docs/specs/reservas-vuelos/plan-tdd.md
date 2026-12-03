# Plan de pruebas funcionales y TDD

Esta matriz vincula los criterios de la [especificación funcional](spec.md) con los casos de prueba por historia. Antes de implementar cada incremento, se acuerdan el contrato y los casos funcionales, se escribe la primera prueba del comportamiento y se verifica que falle por el motivo esperado. Luego se implementa lo mínimo para que pase y se refactoriza con las pruebas en verde. [Ciclo de TDD](https://martinfowler.com/bliki/TestDrivenDevelopment.html)

## Ejecutar la fase roja

Usar Node.js 24 o posterior. Los nombres de las pruebas incluyen los identificadores de la matriz.

```bash
npm ci
npx playwright install chromium
npm test
npm run test:e2e
```

`npm test` incluye dominio, estado del frontend y API. `npm run test:e2e` abre Chromium y separa las sesiones de navegador. En el estado inicial, el entorno de prueba responde `501` frente a peticiones de la aplicación pendiente y las pruebas unitarias señalan el módulo pendiente. Los casos de inactividad usan umbrales simulados de dos y tres minutos para comprobar que el comportamiento depende de la configuración. La regla de la aplicación queda fijada en FR-006 en tres minutos sin editar el formulario de pago. [Especificación funcional](spec.md#hu-02-seleccionar-y-bloquear-un-asiento)

Para concentrarse en el primer comportamiento del incremento, se puede filtrar el caso de prioridad por llegada.

```bash
node --test --test-name-pattern='HU-02.3' backend/test/reservas-api.test.mjs
```

## Conectar la implementación a las pruebas

- **Dominio y frontend.** Las pruebas unitarias esperan `puedeLiberarPorVencimiento` en `backend/src/reservas/vencimiento.ts` y `reducirMapa` en `frontend/src/reservas/estado-mapa.ts`. Son puntos de entrada iniciales de prueba; sus acciones y resultados quedan descritos en las aserciones.
- **API y navegador.** El punto de conexión será `crearEntornoDePruebas` en `backend/test/adaptador.ts`. Recibe el conjunto de datos de prueba, un reloj controlable y el observador de recepción para la prueba de prioridad. Debe levantar la API en un puerto efímero, preparar PostgreSQL de pruebas, proporcionar las credenciales de cada sesión y cerrar los recursos al finalizar. El [contrato inicial del entorno](test-entorno.md) describe sus métodos.
- **Interfaz.** Los casos de Chromium usan las pantallas de búsqueda, mapa y ocupación, con etiquetas accesibles y selectores estables. Los contratos de fase 1 conservan esas rutas, campos y selectores, y definen la titularidad y el registro de las ediciones del formulario. [HTTP y SSE](contracts/http-sse.md) · [Vistas](contracts/ui.md)

## Casos de prueba por historia

| Caso | Escenario y evidencia esperada | Nivel principal |
| --- | --- | --- |
| HU-01.1 | Preparar vuelos con coincidencias y diferencias de origen, destino o fecha. Buscar con los tres filtros y verificar los vuelos esperados, horarios y tarifas. | Integración de API |
| HU-01.2 | Con la lista de vuelos abierta, cambiar el estado de uno de sus resultados y comprobar que la vista lo actualiza sin recargar. | Extremo a extremo |
| HU-02.1 | Dos sesiones abren el mapa del mismo vuelo. Una selecciona el asiento 12A. El asiento sigue disponible en la otra sesión y el total de bloqueados se conserva. | Extremo a extremo |
| HU-02.2 | Una sesión inicia el pago de 12A y obtiene el bloqueo. La otra ve el cambio confirmado por el servidor sin recargar. | Extremo a extremo |
| HU-02.3 | Registrar la primera solicitud y pausar su procesamiento. Registrar la segunda, avanzar el reloj y reanudar. Verificar un solo bloqueo, su vigencia de 10 minutos desde que se concede y el aviso para la segunda sesión. Repetir invirtiendo las sesiones. | Integración con PostgreSQL y verificación del aviso en el mapa |
| HU-02.4 | Con un reloj controlado, llegar al límite de 10 minutos del bloqueo sin confirmar la reserva. Verificar que el asiento queda disponible y que las sesiones reciben el cambio. | Dominio, integración y actualización del mapa |
| HU-02.5 | Con dos umbrales de prueba, comprobar que el asiento sigue bloqueado justo antes del límite sin actividad, se libera al alcanzarlo y otra sesión puede bloquearlo. Verificar que el mapa refleja la liberación sin recargar. | Integración de API, SSE y extremo a extremo |
| HU-03.1 | Confirmar el pago ficticio con un bloqueo vigente. Verificar que el asiento queda ocupado y la respuesta devuelve el código de reserva. Comparar dos reservas distintas para comprobar que tienen códigos diferentes. | Integración con PostgreSQL |
| HU-03.2 | Confirmar desde una sesión. Verificar en el otro mapa que el asiento pasa a ocupado y deja de ser seleccionable, sin recargar. | Extremo a extremo |
| HU-03.3 | Enviar dos confirmaciones concurrentes para el mismo asiento del vuelo. Comprobar que queda como máximo una reserva confirmada. | Integración con PostgreSQL |
| HU-04.1 | Partir de totales conocidos y bloquear un asiento. Verificar que disponibles disminuye en uno y bloqueados aumenta en uno. | Integración de API |
| HU-04.2 | Liberar un bloqueo por vencimiento y repetir con la inactividad simulada. Verificar que bloqueados disminuye en uno y disponibles aumenta en uno. | Integración de API |
| HU-04.3 | Confirmar una reserva con bloqueo vigente. Verificar que bloqueados disminuye en uno y ocupados aumenta en uno. | Integración de API |
| HU-04.4 | Mantener abierta la vista de ocupación. Aplicar bloqueo, liberación y confirmación en escenarios controlados y comprobar que los totales cambian en vivo. | Extremo a extremo |

Antes de implementar la búsqueda y el panel, cubrir FR-011 con un reloj controlado. Probar una consulta para el día anterior en el aeropuerto de origen, dos salidas de su día actual a ambos lados de la hora actual y una salida que pase entre mostrarla y seleccionarla. Repetir la validación del día cuando la zona del navegador y la del origen estén en fechas distintas. Comprobar también el acceso directo a un vuelo cuya salida ya pasó.

Antes de implementar HU-02.5, ampliar su verificación con una edición que reinicie el contador y una secuencia de ediciones que llegue al máximo de 10 minutos desde la concesión. La liberación debe respetar el primer límite que se cumpla.

Antes de implementar el pago simulado de HU-03, ampliar la verificación con un recorrido por tipo de tarjeta ficticia. Cada recorrido debe mostrar el boleto y su código en la aplicación, con cero cobros y cero notificaciones externas. Probar también una confirmación con bloqueo vigente después de la salida del vuelo. La aplicación debe rechazarla e indicar el motivo, con cero reservas y cero boletos generados.

Para FR-012, cubrir la recarga y una pestaña adicional de la sesión titular con el reloj controlado. Verificar que se conserva el mismo bloqueo y los mismos plazos. Desde una sesión independiente, comprobar que un intento con ese bloqueo no genera reserva ni boleto.

Para FR-007, simular una confirmación recibida antes del vencimiento y verificada justo al cumplirse el plazo o después. Verificar el rechazo y que la operación no genera reserva ni boleto. Cubrir los vencimientos por inactividad y por límite absoluto.

La [especificación del panel de HU-04](dashboard-hu-04.md#cobertura-tdd) detalla los casos de selección de vuelo y reconexión que se añadirán antes de implementar esa navegación.

## Orden del primer incremento

1. Usar el [contrato de HU-02](contrato-hu-02.md) y los datos del vuelo `V001` con el asiento `12A` disponible.
2. Llevar a verde la prueba HU-02.3, que parte de una lectura del mapa. Conectar el adaptador a PostgreSQL de pruebas, implementar la lectura y el mínimo de inicio de pago para que pasen las dos variantes de prioridad. Refactorizar antes de conectar el mapa de React.
3. Añadir uno por uno los casos de selección provisional, difusión y vencimiento. Usar reloj controlado y sincronización explícita entre solicitudes para que la verificación dependa del orden registrado y del tiempo simulado.
4. Verificar el flujo ensamblado con dos sesiones de navegador. Vincular la prueba y su resultado al issue correspondiente antes de marcar el criterio de aceptación.

Las pruebas del módulo validarán las reglas de dominio aisladas. Las pruebas de la API cubrirán las transacciones con PostgreSQL, y las pruebas de navegador verificarán lo que ven ambas sesiones. La validación en AWS se incorpora al [plan de infraestructura](../../iac.md) y al [checklist de salida](https://github.com/festem200/davKata-ReservasVuelos/issues/15).

La revisión de [seguridad](../../seguridad.md) define la evidencia de titularidad, vencimiento y concurrencia para HU-02, y las comprobaciones de disponibilidad y recuperación en `laboratory`.
