# Flujo de trabajo del repositorio

- Para cada nuevo cambio, parte de `origin/integration` y crea una rama `feat/<descripcion>`.
- Publica la rama de trabajo y lleva los cambios a `integration` mediante una pull request desde `feat/*`.
- Promueve avances a `laboratory` mediante una pull request desde `integration`. Para promoverlos a `main`, abre la pull request desde `laboratory`.
- Publica avances periódicos en cambios pequeños y verificables. Actualiza `docs/bitacora.md` con las decisiones, los cambios, las verificaciones y los pendientes de cada avance.
