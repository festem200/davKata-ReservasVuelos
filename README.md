# DaviAir

Prototipo de reservas nacionales de Colombia. Permite comprar un viaje de solo ida o ida y regreso con pasajeros y pago ficticios. Cada persona elige un asiento por tramo. Al iniciar el pago se bloquea el grupo completo de plazas. El administrador inicia sesión para consultar la cabina y la ocupación en vivo.

## Estructura del proyecto

| Ruta | Contenido |
| --- | --- |
| `backend/` | Código del servidor y la API. |
| `frontend/` | Código de la aplicación cliente. |
| `shared/` | Contratos TypeScript compartidos entre Express y React. |
| `docs/` | Especificaciones, arquitectura, uso de IA y bitácora. |

## Ejecución local

Usa Node.js 24, npm y PostgreSQL 18. Chromium se instala con Playwright para los casos de navegador. La guía incluye la creación de las dos bases locales, la carga de vuelos y los comandos de prueba. [Guía de inicio](docs/specs/reservas-vuelos/quickstart.md)

Con `DATABASE_URL` y `SESSION_SECRET` configurados, ejecuta:

```bash
npm ci
npm run demo:seed -- 2026-12
npm run build
npm start
```

La demo abre en `http://127.0.0.1:3000`. La carga de diciembre programa 558 vuelos simulados
en seis rutas colombianas, con una cabina Airbus A320 de 180 asientos por vuelo. Para el panel, configura una credencial local en
`DEMO_ADMIN_PASSWORD` y ejecuta `npm run demo:admin -- operador-demo` con la misma
`DATABASE_URL`. Ingresa en `/admin/ingreso` con la cuenta creada. La sesión administrativa dura
una hora y el cierre termina sus suscripciones de ocupación.

Para las pruebas, configura `TEST_DATABASE_URL` en una base separada. Ejecuta
`npm run typecheck`, `npm test` y `npm run test:e2e`. [Guion de validación](docs/specs/reservas-vuelos/incrementos/experiencia-nacional/quickstart.md)

## Flujo de ramas

Los ambientes son `integration`, `laboratory` y `main`. Los avances se trabajan en la rama `feature` y se publican en `integration` por pull request. [Instrucciones de contribución](AGENTS.md)

## Documentación

- [Especificación funcional](docs/specs/reservas-vuelos/spec.md)
- [Especificación técnica y plan de desarrollo](docs/specs/reservas-vuelos/plan.md)
- [Arquitectura y decisiones técnicas](docs/architecture.md)
- [Diagramas de arquitectura y base de datos](docs/diagrams/README.md)
- [Plan de pruebas funcionales y TDD](docs/specs/reservas-vuelos/plan-tdd.md)
- [Especificación del panel de ocupación (HU-04)](docs/specs/reservas-vuelos/dashboard-hu-04.md)
- [Mapa de skills de desarrollo y calidad](docs/skills-desarrollo.md)
- [Ejemplos de API y frontend](docs/ejemplos-integracion.md)
- [Planeación simulada](docs/planeacion.md) y [tablero de GitHub Projects](https://github.com/users/festem200/projects/2)
- [Wiki del proyecto](https://github.com/festem200/davKata-ReservasVuelos/wiki)
- [Uso de inteligencia artificial](docs/ia.md)
- [Bitácora del proyecto](docs/bitacora.md)
- [Sustentación interactiva](docs/sustentacion/Sustentacion-Reservas-vuelos.html). Abre el HTML en el navegador desde una copia del repositorio para reproducir las evidencias.
