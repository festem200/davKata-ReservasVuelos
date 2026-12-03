# Flujo de trabajo del repositorio

- Los ambientes de esta kata son `integration`, `laboratory` y `main`.
- Prepara los avances en la rama `feature` y sincronízala con `integration` antes de comenzar el siguiente avance.
- Publica los cambios en `integration` mediante una pull request cuya rama de origen sea `feature`.
- Publica avances periódicos en cambios pequeños y verificables. Actualiza `docs/bitacora.md` con las decisiones, los cambios, las verificaciones y los pendientes de cada avance.

## SDD y TDD

- Define primero los criterios de aceptación, las decisiones de arquitectura y el contrato del incremento en `docs/`.
- Para implementar cada comportamiento, escribe una prueba que falle por el motivo esperado. Agrega el código mínimo para que pase y refactoriza con las pruebas en verde.
