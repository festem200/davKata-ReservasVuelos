# Guía de inicio y validación TDD

Ejecutar los comandos desde la raíz del repositorio con Node.js 24 y npm. Chromium se instala mediante Playwright. Para la fase de integración, usar PostgreSQL 18 local o un contenedor desechable de esa versión.

## Instalar y comprobar

```bash
npm ci
npx playwright install chromium
```

La fase roja inicial registró `501` en los dos órdenes de HU-02.3. Con la implementación actual, el comando focalizado verifica ambos órdenes sobre PostgreSQL. [Contrato de HU-02](contrato-hu-02.md) · [Bitácora](../../bitacora.md)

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

El adaptador crea un esquema aislado por escenario en `TEST_DATABASE_URL` y lo elimina al cerrar. Usa una base local de pruebas y un usuario con permiso para crear esquemas. Los escenarios de tiempo usan un reloj controlado.

```bash
npm run typecheck
npm test
npm run test:e2e
node --test --test-name-pattern='HU-02.3' backend/test/reservas-api.test.mjs
```

`npm run test:e2e` compila el frontend antes de abrir Chromium. [Matriz de TDD](plan-tdd.md)

## Validación por incremento

| Incremento | Preparación y recorrido | Resultado esperado |
| --- | --- | --- |
| HU-02.3. Prioridad de llegada | Con `V001` y `12A` disponible, pausar la primera solicitud ya registrada, registrar la segunda y reanudar. Invertir las sesiones y repetir. | En ambos órdenes se concede el primer intento válido. Hay un solo bloqueo y el contrato conserva `201`, `409 ASIENTO_NO_DISPONIBLE` y `venceEn` desde la concesión. |
| HU-02. Estado y plazos | Abrir dos contextos de navegador sobre `V001`, seleccionar en uno, iniciar pago y llevar el reloj a cada vencimiento por separado. Editar el formulario para verificar la renovación de inactividad. | Seleccionar no altera el inventario. Los cambios llegan sin recarga. El asiento se libera al primer límite entre 3 minutos sin edición y 10 minutos desde la concesión. |
| HU-03. Pago y titularidad | Confirmar con crédito y débito ficticios. Recargar y abrir la URL de pago en una pestaña de la misma sesión y luego en otra sesión. Probar confirmaciones simultáneas y los límites del vuelo y del bloqueo. | El titular conserva los plazos. Solo una reserva ocupa el asiento. Hay un código en el boleto, sin cobros ni notificaciones externas. La sesión ajena, el bloqueo vencido y el vuelo ya salido no generan reserva. |
| HU-01. Búsqueda | Buscar por origen, destino y fecha. Preparar dos salidas del mismo día del origen a ambos lados del reloj. Cambiar el estado de un resultado con la lista abierta. | El día se interpreta en el origen y la salida se compara como instante. La lista incluye solo las salidas elegibles. Los cambios de estado se muestran sin recarga. |
| HU-04. Ocupación y reconexión | Abrir `/vuelos/V001/ocupacion`, bloquear, liberar y confirmar. Interrumpir SSE, cambiar el inventario y reconectar. | Los tres totales coinciden con el inventario. El panel recupera el estado vigente tras reconectar y no mezcla datos de otro vuelo. |

## Arrancar la demo local

Con el contenedor PostgreSQL anterior, crea una base independiente para la demo. La carga usa el mes actual de Bogotá por defecto y acepta un mes explícito en formato `AAAA-MM`.

Para ensayar los cambios de estado de un vuelo, arranca con `DEMO_ESTADOS=1 npm start` usando
la base local de demo. Abre una búsqueda en el navegador y escribe en la terminal del servidor
`estado M101-20261218 retrasado`, `estado M101-20261218 cancelado` o
`estado M101-20261218 agotado`. Usa un identificador y una fecha que todavía estén disponibles.
El comando confirma la escritura en la terminal y la lista abierta se actualiza mediante SSE.
El control requiere un host de loopback y opera desde la entrada estándar del proceso.

La carga programa tres salidas diarias por sentido para los cuatro pares de ciudades de la
demo. En diciembre de 2026 son 744 salidas simuladas. Bogotá a Medellín mantiene las **08:30**,
**12:00** y **17:15**, hora de Bogotá. La cabina Airbus A320 tiene 180 plazas en 30 filas,
con tres asientos a cada lado del pasillo. La actualización de cabinas anteriores conserva códigos,
estados, reservas y bloqueos. Las recargas posteriores conservan el conteo de plazas.

```bash
docker exec kata-reservas-pg createdb -U kata kata_reservas_demo
export DATABASE_URL='postgresql://kata:kata-local@127.0.0.1:55432/kata_reservas_demo'
export SESSION_SECRET="$(openssl rand -hex 32)"
npm run demo:seed -- 2026-12
npm run build
npm start
```

Abre `http://127.0.0.1:3000`. Busca Bogotá a Medellín en una fecha futura del mes cargado.
La búsqueda muestra las salidas que aún puedes elegir según la hora de Bogotá. Registra los
pasajeros ficticios, elige los asientos, inicia el pago y completa el formulario. El boleto muestra
el código de la reserva. En otro contexto, inicia sesión desde **Ocupación**, elige el mismo vuelo
y comprueba los cambios de la plaza y los totales.

Para crear la cuenta de la demo, define `DEMO_ADMIN_PASSWORD` en la terminal y ejecuta
`npm run demo:admin -- operador-demo` con la misma `DATABASE_URL`. Tus credenciales se
introducen en `/admin/ingreso`.

`PORT` cambia el puerto local. Mantén el mismo `SESSION_SECRET` durante un reinicio para recuperar los bloqueos vigentes.
