# Lista de calidad de la especificación de reservas de vuelos

- **Propósito** Validar la especificación antes de planificar los incrementos.
- **Creada** 2026-12-02
- **Especificación** [Reservas de vuelos](../spec.md)

## Content Quality

- [x] La especificación funcional describe resultados observables y mantiene los detalles de implementación en los contratos y el plan.
- [x] El objetivo explica el recorrido de reserva nacional y la consulta administrativa en vivo.
- [x] El texto usa términos funcionales para las personas que revisan el alcance.
- [x] Están completos el objetivo, los escenarios, los requisitos, las entidades, los supuestos y los criterios de éxito.

## Requirement Completeness

- [x] Quedaron resueltos todos los marcadores de aclaración.
- [x] Los requisitos funcionales describen resultados comprobables.
- [x] Los criterios de éxito se pueden medir mediante escenarios, conteos o el límite de tiempo indicado.
- [x] Los criterios de éxito se verifican desde el comportamiento observable del prototipo.
- [x] Los escenarios documentan las precondiciones funcionales necesarias para el resultado esperado.
- [x] Están identificados los casos de competencia, vencimiento, salida pasada, ruta no elegible, conflicto parcial y sesión administrativa vencida.
- [x] Está delimitado el alcance nacional, el pago simulado y el panel administrativo de consulta.
- [x] Se identifican la procedencia del catálogo, los datos ficticios y las sesiones de prueba.

## Feature Readiness

- [x] Cada requisito se vincula a su historia y a los criterios funcionales de aceptación.
- [x] Las cuatro historias cubren la búsqueda, el bloqueo, la confirmación y la ocupación.
- [x] Los criterios de éxito cubren los resultados observables de las cuatro historias. Su ejecución corresponde a la fase de pruebas.
- [x] Los requisitos funcionales mantienen el foco en lo que hace el sistema y lo que ve la persona.

## Notes

- **FR-006 / HU-02.5.** El cliente confirmó 3 minutos sin editar un campo del formulario de pago. El tiempo se cuenta desde la concesión o desde la última edición y respeta el máximo de 10 minutos desde la concesión.
- **FR-011 / HU-01, HU-04.** La elegibilidad se verifica por la fecha y la hora de salida, también al volver a consultar o al elegir un resultado que ya estaba visible.
- **Incremento de experiencia nacional.** FR-013 a FR-016 cubren selección nacional y portada. FR-017 a FR-020 cubren pasajeros, cabina, atomicidad y boletos. FR-021 y FR-022 cubren sesión administrativa y mapa en vivo. FR-023 y SC-010 fijan los trayectos, las fechas, el mínimo de horarios y los filtros del calendario de la demo. Los criterios SC-006 a SC-010 describen la verificación del incremento. [Guía y datos de prueba](../incrementos/experiencia-nacional/quickstart.md)
