# Plan de implementación de experiencia nacional

- **Rama** `feature`
- **Fecha** 2026-12-02
- **Entrada** [Especificación del incremento](spec.md)

## Summary

Ampliar el recorrido público desde la búsqueda hasta el boleto, incorporar una cabina común de
selección y consulta, y proteger el panel administrativo. El trabajo se entrega por historia, con
migraciones compatibles y pruebas en rojo antes de cada cambio.

## Technical Context

| Aspecto | Decisión |
| --- | --- |
| Plataforma | React y TypeScript con Vite. Monolito modular Node.js 24, Express y PostgreSQL 18. |
| Datos | Catálogo colombiano derivado de Aerocivil y calendario sintético repetible por mes. La carga de demo completa el sentido inverso de cada par y usa las mismas claves de aeropuerto. Diciembre de 2026 cubre al menos tres horarios diarios en los ocho trayectos, con una cabina comercial Airbus A320 de 180 plazas por salida. La ampliación se aplica al recargar el mes y conserva las salidas existentes. |
| Sesiones | Identidad existente del comprador. Identidad y sesión administrativa independientes y revocables. |
| Comunicación | HTTP para operaciones e instantáneas, SSE para cambios persistidos. |
| Concurrencia | Una instancia de recepción según la constitución. Admisión FIFO común de intentos de inicio de pago. |
| Verificación | Node para reglas, PostgreSQL aislado con reloj controlable y Chromium con sesiones de compra y administración independientes. |

## Constitution Check

| Principio | Antes del diseño | Resultado del diseño |
| --- | --- | --- |
| I. Especificación | Limitar sesiones administrativas y viajes agrupados a lo aprobado en el incremento. | FR-013 a FR-023 cubren el alcance. La compra sigue siendo anónima. |
| II. TDD | Verificar primero filtros, asignaciones, conflictos y autorización. | Cada fase de tareas empieza con pruebas y conserva las regresiones previas. |
| III y IV. Inventario y tiempo real | Mantener prioridad, atomicidad y plazos. | Bloqueo de conjunto, instantánea coherente de mapa y totales, y eventos posteriores a la confirmación de la transacción. |
| V y VI. Arquitectura y validación | Reutilizar módulos y proteger datos. | El comprador y el administrador comparten el mapa y el inventario. Las sesiones y los contratos de acceso son distintos. |
| VII. Catálogo nacional | Registrar procedencia, evitar duplicados y conservar el carácter simulado. | El catálogo usa la fuente histórica, los selectores son accesibles y la carga preserva las reservas existentes. |

## Project Structure

- La [investigación](research.md) registra las decisiones que afectan el diseño.
- El [modelo lógico](data-model.md) cubre migraciones aditivas y contratos de datos.
- Los contratos de [vistas](contracts/ui.md) y [HTTP y SSE](contracts/http-sse.md) identifican las interfaces y sus cambios.
- La [guía de validación](quickstart.md) usa los [datos de prueba](fixtures/colombia.json).
- Las [tareas del incremento](tasks.md) complementan el backlog original y usan numeración posterior a T054.

## Orden de entrega

1. Preparar datos deterministas y probar la migración sobre el inventario existente.
2. Entregar HU-01 con catálogo, portada, calendario mensual y selección de vuelos. Comprobar
   con un reloj de prueba todo diciembre de 2026 y conservar los filtros de elegibilidad.
3. Entregar HU-02 con cabina y bloqueo agrupado, y HU-03 con los datos de pasajeros, pago y boletos.
4. Entregar HU-04 con autenticación y consulta en vivo. Puede avanzar desde el contrato de inventario
   sin esperar el pago agrupado. La aceptación final usa ambas sesiones.
5. Ejecutar la regresión de la aplicación y la demostración solo ida y con regreso. Publicar por
   `feature` a `integration` con evidencia de pruebas. La promoción conserva sus criterios actuales.

**Puntos de coordinación.** T047, T048 y T049 de convergencia tienen regresiones relacionadas con
vigencia, errores por campo y pérdida de selección. Reutilizarlas cuando estén disponibles o
satisfacer los mismos casos antes de aceptar el incremento. Coordinar cambios compartidos en
`backend/src/app.ts`, `frontend/src/main.tsx` y las pruebas de navegador.
