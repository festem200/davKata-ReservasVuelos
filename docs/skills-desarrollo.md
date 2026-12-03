# Mapa de skills para SDD y TDD

Estas cinco skills se proponen para la kata como guías de trabajo reutilizables, definidas con apoyo de IA. Cada una tiene una responsabilidad y una entrega revisable. La asignación de personas se mantiene en la planeación del proyecto.

| Skill propuesta | Cuándo se usa | Qué entrega |
| --- | --- | --- |
| `reservas-backend` | Al definir o implementar el dominio, la API, la persistencia o los eventos SSE. | Reglas del servidor vinculadas a criterios de aceptación, contraejemplos y pruebas del dominio o de la API. En HU-04, es responsable de que los totales coincidan con los estados guardados. |
| `reservas-frontend` | Al diseñar o implementar pantallas, navegación y estados de interacción. | Recorrido de la persona, comportamiento ante carga y error, criterios de accesibilidad y pruebas de la vista. En HU-04, es responsable de la elección del vuelo y de mostrar los totales del vuelo activo. |
| `reservas-integracion` | Cuando un flujo necesita conectar la interfaz, la API y los eventos. | Contrato HTTP y SSE revisado con ambos componentes, datos de prueba y evidencia del recorrido completo. En HU-04, verifica el cambio de vuelo, las actualizaciones y la reconexión. |
| `reservas-infraestructura` | Al definir o cambiar ambientes, infraestructura como código, permisos, despliegues o recuperación. | Plan de infraestructura revisable, configuración por ambiente, permisos necesarios y pasos de despliegue y verificación. Registra los riesgos y pendientes antes de aplicar cambios. |
| `reservas-calidad` | Al revisar una especificación, una prueba o un cambio antes de aceptar el resultado. | Hallazgos con evidencia sobre cobertura, legibilidad, buenas prácticas y defectos. Revisa primero el criterio, el caso y el cambio. Después ejecuta las pruebas pertinentes y registra qué pasó, qué falló y qué sigue pendiente. |

## Orden de trabajo por incremento

1. Especificar el comportamiento y sus criterios de aceptación en SDD. Backend y frontend exponen sus necesidades e integración revisa el contrato compartido.
2. Escribir el caso de TDD. Calidad revisa que el caso represente el criterio, que compruebe el resultado observable y que pueda distinguir el fallo esperado de un problema del entorno. Después se ejecuta la prueba para confirmar la fase roja.
3. En la etapa de desarrollo, implementar el mínimo para pasar la prueba y refactorizar. Revisar el cambio y volver a ejecutar las pruebas afectadas.
4. Ejercitar el flujo ensamblado cuando estén disponibles ambos componentes. Registrar la evidencia en la historia o subtarea y el avance en la bitácora.

[Especificación del panel](specs/reservas-vuelos/dashboard-hu-04.md) · [Plan TDD](specs/reservas-vuelos/plan-tdd.md) · [Planeación](planeacion.md)
