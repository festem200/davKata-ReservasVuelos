# Guía de inicio y validación TDD

Ejecutar los comandos desde la raíz del repositorio con Node.js 24 y npm. Chromium se instala mediante Playwright. Para la fase de integración, usar PostgreSQL 18 local o un contenedor desechable de esa versión.

## Fase roja disponible

```bash
npm ci
npx playwright install chromium
node --test --test-name-pattern='HU-02.3' backend/test/reservas-api.test.mjs
```

En el punto de partida, las dos variantes de HU-02.3 fallan con `501` al leer el mapa inicial, porque el adaptador todavía usa el servidor de respaldo. Después de conectar la aplicación, la primera necesidad es obtener `200` en esa lectura. Entonces se alcanza la prueba de prioridad en ambos órdenes y se verifica el `201`, el `409`, el plazo desde la concesión y el único bloqueo persistido. [Contrato de HU-02](contrato-hu-02.md) · [Adaptador de pruebas](test-entorno.md)

```bash
npm test
npm run test:e2e
```

`npm test` cubre dominio, API y reductor. `npm run test:e2e` usa Chromium para las vistas y las sesiones del navegador. Durante la implementación, ejecutar primero el caso del incremento, confirmar el fallo esperado, añadir el cambio mínimo y refactorizar en verde. Volver a ejecutar los casos afectados antes de cerrar el incremento. [Matriz de TDD](plan-tdd.md)

## Preparar PostgreSQL para la fase de integración

Ejemplo con Docker. Las credenciales del ejemplo solo identifican el contenedor local de pruebas.

```bash
docker run --rm --name kata-reservas-pg -d \
  -e POSTGRES_USER=kata -e POSTGRES_PASSWORD=kata-local \
  -e POSTGRES_DB=kata_reservas_test \
  -p 127.0.0.1:55432:5432 postgres:18
docker exec kata-reservas-pg pg_isready -U kata -d kata_reservas_test
export TEST_DATABASE_URL='postgresql://kata:kata-local@127.0.0.1:55432/kata_reservas_test'
```

Tras implementar el adaptador, este recibirá `TEST_DATABASE_URL`, preparará datos aislados por escenario, iniciará un puerto efímero y cerrará recursos al terminar. `ahora()` y `procesarVencimientos()` permitirán recorrer los límites sin esperar minutos reales. La comprobación de la fase roja inicial se puede ejecutar con el servidor de respaldo antes de disponer de PostgreSQL.

## Validación por incremento

| Incremento | Preparación y recorrido | Resultado esperado |
| --- | --- | --- |
| HU-02.3. Prioridad de llegada | Con `V001` y `12A` disponible, pausar la primera solicitud ya registrada, registrar la segunda y reanudar. Invertir las sesiones y repetir. | En ambos órdenes se concede el primer intento válido. Hay un solo bloqueo y el contrato conserva `201`, `409 ASIENTO_NO_DISPONIBLE` y `venceEn` desde la concesión. |
| HU-02. Estado y plazos | Abrir dos contextos de navegador sobre `V001`, seleccionar en uno, iniciar pago y llevar el reloj a cada vencimiento por separado. Editar el formulario para verificar la renovación de inactividad. | Seleccionar no altera el inventario. Los cambios llegan sin recarga. El asiento se libera al primer límite entre 3 minutos sin edición y 10 minutos desde la concesión. |
| HU-03. Pago y titularidad | Confirmar con crédito y débito ficticios. Recargar y abrir la URL de pago en una pestaña de la misma sesión y luego en otra sesión. Probar confirmaciones simultáneas y los límites del vuelo y del bloqueo. | El titular conserva los plazos. Solo una reserva ocupa el asiento. Hay un código en el boleto, sin cobros ni notificaciones externas. La sesión ajena, el bloqueo vencido y el vuelo ya salido no generan reserva. |
| HU-01. Búsqueda | Buscar por origen, destino y fecha. Preparar dos salidas del mismo día del origen a ambos lados del reloj. Cambiar el estado de un resultado con la lista abierta. | El día se interpreta en el origen y la salida se compara como instante. La lista incluye solo las salidas elegibles. Los cambios de estado se muestran sin recarga. |
| HU-04. Ocupación y reconexión | Abrir `/vuelos/V001/ocupacion`, bloquear, liberar y confirmar. Interrumpir SSE, cambiar el inventario y reconectar. | Los tres totales coinciden con el inventario. El panel recupera el estado vigente tras reconectar y no mezcla datos de otro vuelo. |

## Arranque para la demo implementada

El incremento de puesta en marcha incorporará `npm run build` y `npm start`. Cuando existan esos scripts y se hayan preparado las migraciones y los datos de demostración, se usará una base local distinta de la de pruebas para `DATABASE_URL`. `SESSION_SECRET` será un secreto del entorno para firmar sesiones y `PORT` el puerto de Express. La guía de entrega completará los comandos de migración y alta de datos al implementarlos.

```bash
npm run build
npm start
```

Abrir la URL que informa Express y recorrer búsqueda, mapa, pago ficticio, boleto y panel con dos sesiones independientes. En AWS, repetir los casos de concurrencia y reconexión, incluido el reemplazo de una tarea con un bloqueo vigente. [Diseño de AWS](../../aws.md#verificación-en-aws)
