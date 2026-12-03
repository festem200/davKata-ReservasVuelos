# Uso de inteligencia artificial

## Herramientas utilizadas

Codex, con GPT-6 como modelo base de la sesión inicial. Se usó para explicar Spec-Driven Development, revisar el PDF del enunciado y preparar la estructura, la documentación y las primeras especificaciones.

## Prompts y casos de uso

Fragmentos de las instrucciones de la sesión inicial:

> necesito que vayas documentando todo en un punto MD de todo lo que vamos haciendo.

> Entonces necesito que crees esa estructura desde un inicio y crees también el repositorio público donde se va a subir todo esto.

Esas instrucciones guiaron la creación de la bitácora y de la estructura de entrega descrita en el PDF.

## Refactorización y criterio propio

Codex apoyó la implementación de las tareas de Spec Kit y la verificación de cada incremento en PostgreSQL y Chromium. En la revisión de código, las pruebas detectaron propiedades de parámetro que Node 24 no ejecuta con el borrado de tipos. Se cambiaron a campos explícitos y se activó la verificación de sintaxis borrable en TypeScript. La prueba del panel también llevó a asociar la etiqueta del selector por identificador y a reabrir el canal cuando el navegador recibe un `503` transitorio. [Bitácora](bitacora.md)

## Impacto

La asistencia se aplicó a la lectura del enunciado, la preparación de la estructura inicial y la redacción de las especificaciones. La estimación del tiempo ahorrado queda pendiente de medición.
