# Diagnóstico inicial del despliegue

El plan de despliegue se mantiene en la [wiki](https://github.com/festem200/davKata-ReservasVuelos/wiki/Plan-de-implementacion). Este diagnóstico corresponde al estado de `integration` del 2 de diciembre de 2026.

## Aplicación y verificaciones

- Node.js 24, Express y TypeScript implementan el backend; React, TypeScript y Vite implementan el frontend. `shared/` contiene contratos usados por ambos.
- `npm ci` instala las dependencias; `npm run typecheck` y `npm run build` pasaron. Vite genera `frontend/dist`. Las pruebas son `npm test` y `npm run test:e2e`; requieren el entorno de PostgreSQL descrito en la guía de inicio y no se ejecutaron en este diagnóstico.
- PostgreSQL 18 almacena los datos. Las migraciones están en `backend/db/migrations/` y se ejecutan al iniciar el servidor. Se necesitan `DATABASE_URL` y `SESSION_SECRET`; el puerto predeterminado es 3000 y `HOST` permite configurar la escucha.
- El Dockerfile existente compila el frontend y lo sirve junto con la API. Hay que validar la imagen y definir cómo coordinar las migraciones antes de un despliegue con varias réplicas.

## Integración de frontend y API

El frontend usa rutas relativas para HTTP y SSE. La sesión usa una cookie `HttpOnly`, `SameSite=Lax` y `Secure` bajo HTTPS. Separar Firebase Hosting y la API requiere diseñar y probar el origen, las cookies, la protección de escrituras y la reconexión SSE; no basta con cambiar la URL de la API. También debe preservarse el orden de solicitudes por asiento cuando se cambie el número de instancias.

## Accesos y decisiones pendientes

- `festem200` tiene permisos administrativos en el repositorio de GitHub.
- `festem2000@gmail.com` tiene el rol Owner en `kata-e1-reserva-vuelo`; el proyecto está activo y la facturación habilitada. No se han comprobado permisos heredados ni políticas de organización.
- La compilación produce contenido estático; falta verificar la habilitación y compatibilidad de Firebase en el proyecto.
- El ambiente se necesita únicamente para una jornada. Santiago (`southamerica-west1`) es una región candidata; se debe comparar la latencia real desde Colombia con otras regiones disponibles antes de considerarla óptima.
- Faltan cuotas, estimación y control del gasto. Las APIs de GKE, Artifact Registry, Cloud SQL Admin y Firebase no figuraban entre las habilitadas al revisar el proyecto. No se han habilitado servicios ni creado recursos.
- Terraform y Firebase CLI no estaban disponibles en el entorno al hacer el diagnóstico. Las credenciales y los valores sensibles no deben registrarse en el repositorio.

## Duración y retirada

El ambiente es temporal. Antes de crearlo se debe registrar la hora de finalización y un responsable para ejecutar y verificar su retirada: aplicación, clúster, base de datos, balanceador, IP, NAT, registros e imágenes. Revisar también copias, almacenamiento y el estado remoto, que pueden seguir generando cargos. La eliminación de la base y sus copias destruye los datos; confirmar qué evidencia debe conservarse antes de retirarlos. Las alertas de presupuesto no detienen el gasto automáticamente.
