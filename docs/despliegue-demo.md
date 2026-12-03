# Contrato inicial de despliegue de la demo

La aplicación conserva un único origen HTTPS para interfaz, API y SSE. Una sola réplica procesa las solicitudes de reserva; la estrategia `Recreate` evita que dos réplicas tramiten pagos simultáneamente durante un despliegue. PostgreSQL permanece privado y el proxy de Cloud SQL cifra la conexión usando identidad de cargas, sin llaves persistentes. El nombre temporal `136-81-86-56.sslip.io` depende de un servicio DNS externo y requiere un certificado administrado válido antes de anunciar la aplicación.

## Criterios antes de publicar

- La imagen debe corresponder al commit promovido de `laboratory` a `main` y pasar las pruebas del proyecto.
- La sesión y el origen de las escrituras deben funcionar bajo HTTPS; el balanceador redirige HTTP a HTTPS y los secretos nunca se publican en Git o logs.
- La base debe tener credenciales de aplicación, conexión cifrada y migraciones verificadas. La aplicación ejecuta las migraciones al iniciar; se debe revisar el procedimiento de reversión y concurrencia antes de habilitar el despliegue.
- Verificar búsqueda, dos sesiones, reserva, panel y reconexión SSE a través del dominio temporal. No dar la URL por lista hasta que el certificado esté activo.
- La demo termina el 3 de diciembre a las 12:00 p. m. hora de Bogotá. El retiro no está automatizado; seguir el issue [#163](https://github.com/festem200/davKata-ReservasVuelos/issues/163) y confirmar los datos que deben conservarse antes de eliminar recursos.

El workflow de producción comprueba que el commit sea un merge de `laboratory` a `main`, ejecuta las pruebas y usa OIDC. El despliegue está bloqueado hasta configurar el secreto Kubernetes `reservas-app` y fijar `PRODUCTION_DEPLOY_ENABLED=true` en el ambiente `main`. No activar el interruptor hasta verificar la conexión cifrada a PostgreSQL, el secreto y el procedimiento de prueba. El certificado y el balanceador pueden tardar en aprovisionarse; un fallo de HTTPS no significa que el despliegue haya terminado correctamente.

Para incorporar cambios del calendario simulado, configura temporalmente `DEMO_CALENDAR_MONTH` en el ambiente de GitHub `main` con un mes `AAAA-MM`. Después del rollout, el workflow ejecuta la carga idempotente desde el contenedor de la versión promovida, usando la conexión de la app a PostgreSQL. Comprueba los vuelos por HTTPS y retira la variable después de verificar la carga. Para diciembre de 2026, una consulta Cali a Bogotá para el día 17 debe mostrar tres salidas antes del primer horario.

## Identidad de la publicación y promoción de imágenes

`integration` registra una versión `-alpha.N` tras pasar la suite. `laboratory` registra una
`-rc.N` después de validar y exportar la imagen OCI. La etiqueta de cada publicación referencia
su commit y su ejecución de pruebas. La versión estable se elige desde la base de `package.json`
y debe superar cualquier etiqueta estable previa. Al preparar una nueva base, actualizar también
el archivo de bloqueo de npm. Un reintento del mismo commit reutiliza su versión.

El workflow de laboratorio conserva el archivo OCI y su digest como artefacto de la ejecución.
Producción identifica el commit fuente de la promoción, verifica que su árbol coincide con el
de `main` y descarga el candidato de una ejecución exitosa de laboratory. Lo importa al registro
sin cambiar el digest y despliega con una referencia `@sha256:`. La etiqueta estable registra
la evidencia de la candidatura, las pruebas y el digest tras la verificación del despliegue.

## Cuenta administrativa de demostración

El flujo manual **Crear cuenta administrativa de DaviAir en producción** se ejecuta desde `main`. Usa la identidad de GKE del despliegue y ejecuta el provisionador en el contenedor de aplicación en servicio. La cuenta se llama `admin-daviair` y el provisionador crea una fila nueva. Si el usuario ya existe, la ejecución falla y conserva la credencial anterior.

La contraseña se configura como secreto de ambiente `DAVIAIR_PRD_DEMO_PASSWORD` y se transmite por la entrada estándar de `kubectl exec`. PostgreSQL almacena el hash. Retira el secreto temporal cuando termine la ejecución. La verificación por HTTPS incluye abrir el panel de Ocupación con la cuenta y cerrar la sesión.
