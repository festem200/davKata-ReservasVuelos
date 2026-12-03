# Sistema de Reservas de Vuelos en Tiempo Real

Prototipo para buscar vuelos, elegir un asiento, confirmar una reserva con datos de pago ficticios y consultar la ocupación del vuelo. La selección es provisional. Cuando el servidor acepta el inicio del pago, el asiento se bloquea por hasta 10 minutos. Los cambios de estado se reflejan en los clientes conectados sin recargar la página.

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
npm run demo:seed
npm run build
npm start
```

La demo abre en `http://127.0.0.1:3000`. En otra terminal, configura `TEST_DATABASE_URL` para ejecutar `npm run typecheck`, `npm test` y `npm run test:e2e`.

## Flujo de ramas

Los ambientes son `integration`, `laboratory` y `main`. Los avances se trabajan en la rama `feature` y se publican en `integration` por pull request. [Instrucciones de contribución](AGENTS.md)

## Documentación

- [Especificación funcional](docs/specs/reservas-vuelos/spec.md)
- [Especificación técnica y plan de desarrollo](docs/specs/reservas-vuelos/plan.md)
- [Arquitectura y decisiones técnicas](docs/architecture.md)
- [Diagramas de arquitectura, AWS y base de datos](docs/diagrams/README.md)
- [Diseño de despliegue en AWS](docs/aws.md)
- [Especificación de IaC para AWS](docs/iac.md)
- [Plan de pruebas funcionales y TDD](docs/specs/reservas-vuelos/plan-tdd.md)
- [Especificación del panel de ocupación (HU-04)](docs/specs/reservas-vuelos/dashboard-hu-04.md)
- [Mapa de skills de desarrollo y calidad](docs/skills-desarrollo.md)
- [Ejemplos de API y frontend](docs/ejemplos-integracion.md)
- [Planeación simulada](docs/planeacion.md) y [tablero de GitHub Projects](https://github.com/users/festem200/projects/2)
- [Wiki del proyecto](https://github.com/festem200/davKata-ReservasVuelos/wiki)
- [Uso de inteligencia artificial](docs/ia.md)
- [Bitácora del proyecto](docs/bitacora.md)
