# Uso de inteligencia artificial

## Enfoque

La inteligencia artificial se incorporó como apoyo a lo largo del ciclo de vida de la kata. La primera iniciativa fue trabajar con **Spec-Driven Development (SDD)** para entender el problema, dejar explícitas las decisiones y los criterios antes de implementar cada comportamiento, y convertir esa definición en un plan de trabajo revisable. Después, el flujo combinó SDD con **Test-Driven Development (TDD)** para guiar la implementación mediante pruebas.

La IA ayudó a analizar alternativas y preparar artefactos. Las decisiones y los resultados se contrastaron con el enunciado, el repositorio, las pruebas y las verificaciones registradas. La documentación del proyecto conserva esa trazabilidad; la IA no sustituye la revisión de los cambios ni la evidencia de ejecución.

## Cómo se usó durante el proyecto

1. **Levantamiento y análisis:** se usó Codex para revisar el enunciado, ordenar los requisitos, identificar preguntas y convertir la información inicial en decisiones explícitas.
2. **Validación de enfoque técnico:** antes de implementar un incremento, se analizaron opciones de tecnología, arquitectura y metodología, junto con la factibilidad del cambio y los casos que debía cubrir, frente a las necesidades y restricciones identificadas. Las decisiones resultantes se registraron en los documentos de especificación, investigación y arquitectura.
3. **Especificación y planeación:** con SDD se redactaron historias, criterios de aceptación, contratos y planes. La IA también apoyó la descomposición del trabajo en tareas y la preparación del tablero de GitHub Projects. La [planeación](planeacion.md) y los [artefactos de especificación](specs/reservas-vuelos/) permiten consultar esos resultados.
4. **Diseño de pruebas con TDD:** a partir de los criterios se prepararon casos de prueba concretos. El flujo buscó comprobar primero que la prueba fallara por la conducta esperada, implementar el cambio mínimo y refactorizar con la prueba en verde, conforme al [flujo de trabajo del repositorio](../AGENTS.md).
5. **Implementación e integración:** una vez acordados alcance, tareas y contratos, la IA apoyó el desarrollo de frontend, backend y la integración entre ellos. También se utilizó en los cambios de infraestructura y despliegue, con revisiones y comprobaciones registradas para cada avance.
6. **Documentación continua:** se usó IA para mantener la bitácora, los documentos del flujo de trabajo y la wiki del proyecto al día con decisiones, cambios, verificaciones y pendientes. La [bitácora](bitacora.md) enlaza evidencias y entregas.

## Selección de modelos y control del consumo

El uso se organizó teniendo presente que los modelos se consumen según la actividad y el plan habilitado. Para orientar ese consumo, se eligió **Sol** para tareas de especificación y análisis, y **Luna** para apoyar la implementación. Codex también ayudó a decidir qué modelo usar según el tipo de trabajo.

La elección describe el criterio aplicado en este proyecto; no representa una medición comparativa de calidad ni de costo. Este repositorio no registra tokens, facturación ni ahorro monetario, por lo que no se atribuyen cifras de consumo o ahorro.

## Prompts y skills de apoyo

Se usaron varias instrucciones a lo largo del trabajo. En lugar de presentar una lista extensa de prompts, se resume su propósito: entender el problema, documentar desde el inicio, especificar antes de implementar, derivar pruebas de los criterios, ejecutar tareas pequeñas y dejar evidencia de cada avance.

> necesito que vayas documentando todo en un punto MD de todo lo que vamos haciendo.

> Entonces necesito que crees esa estructura desde un inicio y crees también el repositorio público donde se va a subir todo esto.

La IA también apoyó la definición de guías de trabajo especializadas para frontend, backend, integración, infraestructura y calidad. El [mapa de skills de desarrollo](skills-desarrollo.md) recoge los roles y entregables reutilizables propuestos para esas áreas; las skills Spec Kit del repositorio apoyan las fases de especificación, planeación y ejecución.

## Revisión y evidencia

La asistencia se contrastó con pruebas y verificaciones de los cambios. Por ejemplo, las pruebas detectaron propiedades de parámetro que Node 24 no ejecuta con el borrado de tipos; se cambiaron a campos explícitos y se activó la verificación de sintaxis borrable en TypeScript. La prueba del panel también llevó a asociar la etiqueta del selector por identificador y a reabrir el canal cuando el navegador recibe un `503` transitorio. Los detalles y el contexto están en la [bitácora](bitacora.md).

La estimación del tiempo ahorrado queda pendiente de medición. Los resultados funcionales, las pruebas ejecutadas y las limitaciones de cada avance se documentan en sus respectivas entradas de la bitácora y guías de validación.
