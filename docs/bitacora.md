# Bitácora del proyecto

Registra por fecha las decisiones, los cambios realizados, las verificaciones y los pendientes de cada avance. Actualiza esta bitácora junto con la documentación o el código que cambie.

## 2 de diciembre de 2026 | Inicio del proyecto

### Primera decisión

Adoptamos **Spec-Driven Development (SDD)**, o desarrollo guiado por especificaciones. Para cada funcionalidad, primero definimos el comportamiento esperado y los criterios de aceptación. Luego documentamos las decisiones técnicas y el plan de desarrollo, implementamos y verificamos el resultado contra la especificación.

### Trabajo realizado

- Revisamos las siete secciones de la prueba técnica *Sistema de Reservas de Vuelos en Tiempo Real*.
- Creamos la estructura inicial de entrega con `backend/`, `frontend/`, `shared/`, `README.md` y los documentos obligatorios de arquitectura y uso de IA.
- Documentamos las cuatro historias de usuario, sus escenarios de aceptación y los requisitos técnicos que guiarán la implementación.
- Creamos el repositorio público para la entrega. [festem200/sistema-reservas-vuelos](https://github.com/festem200/sistema-reservas-vuelos)

### Verificaciones

- Comprobamos las rutas de entrega, los enlaces Markdown y la presencia de las cuatro historias de usuario.
- Verificamos que el repositorio pertenece a `festem200` y que su visibilidad es pública.

### Documentos de esta etapa

- [Especificación funcional](specs/reservas-vuelos/spec.md)
- [Especificación técnica y plan de desarrollo](specs/reservas-vuelos/plan.md)
- [Arquitectura y decisiones técnicas](architecture.md)
- [Uso de inteligencia artificial](ia.md)

### Pendientes

- Definir el stack, el patrón arquitectónico y la persistencia.
- Precisar el protocolo de tiempo real y la duración exacta del bloqueo temporal.
- Implementar el prototipo y ejecutar los escenarios de aceptación.
