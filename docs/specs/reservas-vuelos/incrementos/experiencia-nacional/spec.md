# Especificación del incremento de experiencia nacional

- **Rama de trabajo** `feature`
- **Fecha** 2026-12-02
- **Fuente de verdad** [Especificación funcional de la kata](../../spec.md)

## User Scenarios & Testing

| Orden del incremento | Historia aplicable | Prueba independiente |
| --- | --- | --- |
| US1 | [HU-01 Catálogo y selección del viaje](../../spec.md#hu-01-buscar-vuelos) | Buscar desde Bogotá por texto o código. Elegir un viaje de ida y otro con regreso compatible. Buscar una fecha de diciembre en una ruta de la demo y elegir entre al menos tres salidas elegibles. |
| US2 | [HU-02 Cabina y bloqueo por pasajero y tramo](../../spec.md#hu-02-seleccionar-y-bloquear-un-asiento) | Con un borrador de dos pasajeros, elegir cuatro plazas y cotejar dos solicitudes parcialmente solapadas. |
| US3 | [HU-03 Datos de pasajeros, confirmación y boletos](../../spec.md#hu-03-confirmar-una-reserva) | Completar un viaje con dos pasajeros y dos tramos. Verificar total, asignaciones, reintento y rechazo de una sesión ajena. |
| US4 | [HU-04 Panel administrativo](../../spec.md#hu-04-consultar-la-ocupación-del-vuelo) | Ingresar como administrador y observar las transiciones de una plaza desde una sesión de compra independiente. |

La experiencia de búsqueda, los pasos del comprador y el mapa administrativo se describen en
[el contrato de vistas](contracts/ui.md). Los [escenarios de validación](quickstart.md) enlazan con los datos de prueba.

## Requirements

Aplican [FR-013 a FR-023](../../spec.md#functional-requirements) y los requisitos previos relacionados
con fechas, concurrencia, vigencia, confirmación y actualizaciones. El alcance del panel sustituye
la vista pública de ocupación descrita en la primera entrega.

## Success Criteria

Aplican [SC-006 a SC-010](../../spec.md#measurable-outcomes), junto con la regresión de los cinco
criterios previos. La suite de fixtures valida los escenarios de referencia. Las [tareas](tasks.md)
incluyen la implementación y las pruebas sobre la aplicación.

## Assumptions

La compra mantiene una sesión anónima del navegador. Las cuentas administrativas se aprovisionan
para el ambiente de demostración. Todos los datos de pasajeros, pago, horarios, tarifas y
disponibilidad de los escenarios son ficticios. El catálogo de ubicaciones y trayectos se
fundamenta en la fuente pública identificada en la [investigación](research.md).
