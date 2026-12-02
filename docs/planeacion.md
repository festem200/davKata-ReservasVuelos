# Planeación simulada de la kata

Este plan ilustra cómo se repartiría el trabajo entre dos desarrolladores y cómo se decidiría el paso a producción. Los nombres son roles de ejemplo y las fechas son metas simuladas de diciembre de 2026. [Tablero de GitHub Projects](https://github.com/users/festem200/projects/2)

| Historia | Responsable simulado | Entrega estimada | Validación en `laboratory` |
| --- | --- | --- | --- |
| [HU-02 Seleccionar y bloquear un asiento](https://github.com/festem200/davKata-ReservasVuelos/issues/12) | Desarrollador 1 | 15 de diciembre | 17 de diciembre |
| [HU-01 Buscar vuelos](https://github.com/festem200/davKata-ReservasVuelos/issues/11) | Desarrollador 1 | 16 de diciembre | 17 de diciembre |
| [HU-03 Confirmar una reserva](https://github.com/festem200/davKata-ReservasVuelos/issues/13) | Desarrollador 2 | 16 de diciembre | 17 de diciembre |
| [HU-04 Consultar la ocupación del vuelo](https://github.com/festem200/davKata-ReservasVuelos/issues/14) | Desarrollador 2 | 17 de diciembre | 17 de diciembre |

El 14 de diciembre, el responsable técnico y los dos desarrolladores acuerdan los contratos del mapa, el bloqueo y los eventos. HU-02 se aborda primero porque HU-03 necesita un bloqueo vigente y HU-04 depende de sus cambios de estado. El desarrollador 2 puede avanzar con datos de prueba basados en los contratos y verificar la integración cuando esté disponible HU-02.

Cada issue tiene casillas para sus criterios de aceptación. Se marcan después de verificarlos y el issue se cierra con los enlaces a la evidencia o a la pull request. El tablero conserva la responsabilidad, las fechas y el estado de cada historia. El código sigue el flujo `feature` → `integration` por pull request.

Las subtareas de las cuatro historias distinguen los contratos que se deben cerrar, las pruebas que guían la implementación y la verificación de lo que verá el usuario. El [plan de TDD](specs/reservas-vuelos/plan-tdd.md) vincula las pruebas con sus criterios de aceptación. El trabajo de infraestructura lleva su propio desglose en la [especificación de IaC](iac.md).

## Pase simulado a producción

El 17 de diciembre, el equipo valida el recorrido de los dos clientes en `laboratory`, registra los resultados de seguridad, carga y pruebas no funcionales del backend, y revisa cómo se recuperaría el servicio ante un fallo de despliegue.

El 18 de diciembre es la meta simulada para `main`. El responsable técnico revisa los resultados y registra la decisión de salida al cerrar el [checklist de producción](https://github.com/festem200/davKata-ReservasVuelos/issues/15). El [diseño de AWS](aws.md) documenta la infraestructura y la prueba de reconexión. Esta simulación conserva pendiente la configuración de las promociones y de los despliegues reales para cada ambiente.
