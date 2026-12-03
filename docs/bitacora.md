# Bitácora del proyecto

Registra por fecha las decisiones, los cambios realizados, las verificaciones y los pendientes de cada avance. Actualiza esta bitácora junto con la documentación o el código que cambie.

## Preparación antes de implementar la aplicación

Adoptamos SDD al inicio de la kata. Configuramos Spec Kit 1.4.7 con GitHub Copilot después de preparar las especificaciones y las pruebas en fase roja de TDD, antes de implementar la aplicación. [Registro de la configuración](#2-de-diciembre-de-2026--configuración-de-spec-kit-con-github-copilot) · [PR #42](https://github.com/festem200/davKata-ReservasVuelos/pull/42)

## 2 de diciembre de 2026 | Inicio del proyecto

### Primera decisión

Adoptamos **Spec-Driven Development (SDD)**, o desarrollo guiado por especificaciones. Para cada funcionalidad, primero definimos el comportamiento esperado y los criterios de aceptación. Luego documentamos las decisiones técnicas y el plan de desarrollo, implementamos y verificamos el resultado contra la especificación.

### Trabajo realizado

- Revisamos las siete secciones de la prueba técnica *Sistema de Reservas de Vuelos en Tiempo Real*.
- Creamos la estructura inicial de entrega con `backend/`, `frontend/`, `shared/`, `README.md` y los documentos obligatorios de arquitectura y uso de IA.
- Documentamos las cuatro historias de usuario, sus escenarios de aceptación y los requisitos técnicos que guiarán la implementación.
- Creamos el repositorio público para la entrega. [festem200/davKata-ReservasVuelos](https://github.com/festem200/davKata-ReservasVuelos)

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

## 2 de diciembre de 2026 | Nombre del repositorio

Renombramos `sistema-reservas-vuelos` a `davKata-ReservasVuelos` para seguir la convención de `davKata-CoreEcommerce` y `davKata-RastreoEnvios`. Actualizamos el remoto local `origin` y comprobamos que el repositorio conserva su historial y su visibilidad pública.

## 2 de diciembre de 2026 | Especificación del primer incremento

Priorizamos el bloqueo temporal de asientos (HU-02) porque permite comprobar con dos sesiones el problema de concurrencia planteado en el enunciado. Documentamos las transiciones del asiento y el escenario que verifica que solo una sesión obtiene el bloqueo y que las dos ven el asiento disponible cuando vence. Quedan por definir el mecanismo de concurrencia, la duración del bloqueo y el contrato de actualización en tiempo real. [Plan de desarrollo](specs/reservas-vuelos/plan.md#primer-incremento)

## 2 de diciembre de 2026 | Bloqueo al iniciar el pago

Acotamos la retención de asientos para atender el riesgo de denegación de inventario. La selección queda como provisional. El bloqueo comienza cuando el servidor acepta el inicio del pago y dura hasta 10 minutos, con liberación anticipada por inactividad si la reserva sigue sin confirmar. El bloqueo y la liberación se reflejan en tiempo real. Actualizamos los criterios de aceptación y preparamos la justificación y la demo para la sustentación. Queda por definir el umbral de inactividad y las interacciones que cuentan como actividad. [Especificación funcional](specs/reservas-vuelos/spec.md#hu-02-seleccionar-y-bloquear-un-asiento) · [Nota para la sustentación](architecture.md#denegación-de-inventario-y-sustentación)

## 2 de diciembre de 2026 | Flujo de ramas y publicación

Creamos las ramas `integration` y `laboratory` desde el estado publicado de `main`. La primera propuesta para el flujo de trabajo tomó como referencia las otras katas y se corrigió al recibir la aclaración sobre este proyecto.

Los ambientes de esta kata son `integration`, `laboratory` y `main`, con todos los nombres en minúscula. La rama de trabajo se llama `feature`, y cada avance se publica en `integration` mediante una pull request desde esa rama. Registraremos aquí las entregas periódicas. El flujo de promoción a `laboratory` y `main` queda pendiente de definición. [Flujo de trabajo](../AGENTS.md)

## 2 de diciembre de 2026 | Contrato del primer incremento

Avanzamos de la especificación funcional al plan técnico. Redactamos el contrato preliminar para cargar y actualizar el mapa, iniciar el pago y liberar el asiento. El servidor debe resolver la comprobación de disponibilidad y el bloqueo como una sola operación, y publicar cada cambio después de registrarlo. Quedan pendientes el mecanismo de persistencia y concurrencia, el protocolo de tiempo real y la regla exacta de inactividad. [Contrato preliminar](specs/reservas-vuelos/plan.md#contrato-preliminar-del-primer-incremento)

## 2 de diciembre de 2026 | Prioridad por orden de llegada

Si dos solicitudes intentan iniciar el pago por el mismo asiento disponible, la primera solicitud válida según el orden de recepción del servidor obtiene el bloqueo. La otra sesión ve el asiento bloqueado y recibe un aviso para elegir otro. La selección en el mapa sigue siendo provisional. Añadimos al plan una prueba con dos sesiones que invierte el orden de recepción para verificar la prioridad. Queda pendiente elegir cómo registrar y respetar ese orden en la implementación. [Prioridad de solicitudes](specs/reservas-vuelos/plan.md#prioridad-de-solicitudes)

## 2 de diciembre de 2026 | Propuesta técnica para el primer incremento

Propusimos un solo servidor que procese las solicitudes por orden de llegada para cada asiento, PostgreSQL para registrar el bloqueo y SSE para enviar los cambios al mapa. Desglosamos el primer incremento en el modelo de asientos, el inicio de pago, las actualizaciones en vivo y la liberación por inactividad. Añadimos una pausa controlada a la prueba de concurrencia para comprobar la prioridad por llegada. [Propuesta técnica](architecture.md#propuesta-para-el-primer-incremento) · [Tareas](specs/reservas-vuelos/plan.md#tareas-del-primer-incremento)

## 2 de diciembre de 2026 | Frontend, arquitectura y TDD

Comparamos Angular y React para el alcance de la kata y elegimos React con TypeScript y Vite. Documentamos la arquitectura base del backend como monolito modular con Express, PostgreSQL y SSE, junto con el diagrama y las responsabilidades de cada módulo. Adoptamos TDD para convertir los criterios de aceptación de SDD en pruebas antes de implementar cada comportamiento. Quedan por cerrar el modelo de datos, los contratos HTTP y SSE y el criterio de inactividad. [Arquitectura](architecture.md) · [Estrategia de TDD](specs/reservas-vuelos/plan.md#desarrollo-guiado-por-pruebas)

## 2 de diciembre de 2026 | Justificación del frontend para la sustentación

Precisamos por qué elegimos React para el mapa de asientos. La pantalla recibe acciones locales, respuestas del inicio de pago y eventos de disponibilidad. `useReducer` permite expresar esos cambios como transiciones y probar cada una directamente. Documentamos el ejemplo del asiento 12A y la opción equivalente de Angular con signals para explicar la elección en la entrevista. [Decisión de frontend](architecture.md#decisión-de-frontend)

## 2 de diciembre de 2026 | Justificación del monolito modular

Documentamos por qué vuelos, reservas y actualizaciones se despliegan juntos con responsabilidades separadas. El caso del asiento 12A permite explicar cómo el módulo de reservas ordena las solicitudes, PostgreSQL registra el bloqueo y el módulo de actualizaciones lo comunica después de confirmarse la escritura. Distinguimos la arquitectura modular del despliegue con una sola instancia para el prototipo. [Justificación de arquitectura](architecture.md#por-qué-un-monolito-modular)

## 2 de diciembre de 2026 | Despliegue, dependencias y repositorio

Comparamos Serverless, Clean Architecture y monorepo con las decisiones de la kata. Conservamos la instancia única de Express para ordenar solicitudes y entregar actualizaciones por SSE. Aplicaremos el principio de separar las reglas de reservas de los detalles técnicos para facilitar TDD. La estructura Git ya reúne frontend, backend y el espacio compartido en un monorepo. [Comparación de arquitectura](architecture.md#serverless-clean-architecture-y-monorepo)



## 2 de diciembre de 2026 | Tablero y simulación de liderazgo

Creamos las cuatro historias de usuario en GitHub Issues con sus criterios de aceptación y un checklist de salida a producción para el backend. La simulación distribuye dos historias por desarrollador, fija fechas de ejemplo y condiciona la salida a los resultados de `laboratory`. También redactamos ejemplos para explicar cómo interactúan la API y el mapa. [Planeación simulada](planeacion.md) · [Ejemplos de integración](ejemplos-integracion.md)

## 2 de diciembre de 2026 | Wiki y verificación del tablero

Publicamos en la Wiki una portada y dos guías para consultar los ejemplos de API y frontend y la planeación del pase a producción. Las versiones que se revisan junto al código siguen en `docs/`. Verificamos que GitHub Projects registra las cuatro historias y el checklist de salida en estado `Todo`. [Wiki](https://github.com/festem200/davKata-ReservasVuelos/wiki) · [Tablero](https://github.com/users/festem200/projects/2/views/1)

## 2 de diciembre de 2026 | Especificación de IaC y desglose para TDD

Documentamos la planificación de TDD y sus criterios funcionales. [Plan TDD](specs/reservas-vuelos/plan-tdd.md)

## 2 de diciembre de 2026 | Fase roja de TDD

Convertimos en pruebas ejecutables los 13 criterios que ya tienen un comportamiento definido. Ejecutamos 15 casos de Node y seis de Chromium. Los 21 quedaron en rojo por la aplicación pendiente. La regla de liberación anticipada y su efecto en la ocupación quedaron como dos casos `TODO` hasta definir la inactividad. Documentamos el adaptador de pruebas, las sesiones independientes y el reloj controlable para conectar la futura implementación a la suite. [Ejecución de pruebas](specs/reservas-vuelos/plan-tdd.md#ejecutar-la-fase-roja) · [Contrato del entorno](specs/reservas-vuelos/test-entorno.md)

## 2 de diciembre de 2026 | Contrato para llevar HU-02.3 a verde

Fijamos la lectura del mapa, la respuesta `201` para el bloqueo concedido, el `409` para el conflicto y el evento de disponibilidad. El primer paso de implementación será conectar la API y PostgreSQL de pruebas y hacer pasar las dos variantes de prioridad. La inactividad, la titularidad de la confirmación y la reconexión de SSE siguen como decisiones pendientes. [Contrato HU-02](specs/reservas-vuelos/contrato-hu-02.md) · [Tarea de prioridad](https://github.com/festem200/davKata-ReservasVuelos/issues/24)

## 2 de diciembre de 2026 | Suite TDD preparada para el primer desarrollo

Convertimos los casos de inactividad en pruebas ejecutables con umbrales simulados. Los casos especifican cómo comprobar la liberación, su aviso por SSE, la posibilidad de volver a bloquear y los conteos de ocupación. Agregamos las pruebas para los tres cambios de estado del vuelo en el navegador y la comprobación del plazo de diez minutos desde que se concede el bloqueo. Ejecutamos 18 casos con Node y 9 con Chromium. Los 27 quedaron en rojo por la aplicación pendiente y la suite quedó con cero pruebas `TODO`. El umbral y las acciones de inactividad de la aplicación se definirán antes de activar la liberación anticipada. [Plan TDD](specs/reservas-vuelos/plan-tdd.md) · [Tarea de liberación](https://github.com/festem200/davKata-ReservasVuelos/issues/27)

## 2 de diciembre de 2026 | Diseño del panel de ocupación y mapa de skills

Definimos la primera entrega del panel como una vista para elegir un vuelo y consultar su ocupación. Usamos la organización general de DariExpress como referencia para ubicar navegación, encabezado, indicadores y lista. Documentamos los estados de la vista, los casos de prueba existentes y los que se agregarán antes de implementar el panel. Queda pendiente acordar cómo se obtiene la lista de vuelos.

Mapeamos las responsabilidades de backend, frontend, integración y calidad en cuatro skills propuestas. Calidad revisa los criterios, las pruebas y el cambio antes de ejecutar la verificación correspondiente. Revisamos los enlaces del incremento y comprobamos que el cambio publicado es documental. [Especificación del panel](specs/reservas-vuelos/dashboard-hu-04.md) · [Mapa de skills](skills-desarrollo.md)

## 2 de diciembre de 2026 | Elección de base de datos

Documentamos por qué PostgreSQL encaja con el inventario de asientos, la confirmación de reservas en una transacción y el conteo de ocupación. Comparamos la opción relacional con DynamoDB y distinguimos el orden de recepción a cargo de la API de la escritura atómica a cargo de la base. [Decisión de arquitectura](architecture.md#por-qué-postgresql-para-las-reservas)

## 2 de diciembre de 2026 | Configuración de Spec Kit con GitHub Copilot

Adoptamos Spec Kit 1.4.7 con GitHub Copilot como apoyo al flujo SDD de `davKata-ReservasVuelos`. La instalación en la raíz debe generar la configuración de Spec Kit en `.specify/` y las skills de Copilot en `.github/skills/`. El criterio de aceptación es que `specify integration list` muestre Copilot como integración activa, que la skill `speckit-specify` esté disponible y que la inicialización preserve el código y las especificaciones existentes.

Inicializamos con `specify init . --integration copilot --force --non-interactive`. Antes de ejecutar, comprobamos que faltaban la configuración y la skill. Después, verificamos que Copilot quedó como integración predeterminada, que `specify workflow list` reconoce el flujo SDD, que Bash acepta la sintaxis de los scripts generados y que el código y las especificaciones existentes conservan su contenido. Queda pendiente adaptar la plantilla de constitución a las reglas de la kata antes de usarla.

## 2 de diciembre de 2026 | Primera constitución de la kata

Publicamos la versión 1.0.0 de la constitución con los principios de SDD, TDD, integridad del inventario, actualizaciones en tiempo real y arquitectura modular. Usamos Codex para redactarla a partir de las decisiones ya documentadas. Incorporamos el flujo de ramas, los criterios de verificación y el procedimiento para revisar enmiendas. Comprobamos la estructura de Spec Kit, la versión, las fechas y los enlaces a las decisiones vigentes. Los contratos aún deben precisar la titularidad del bloqueo, la inactividad y la reconexión. [Constitución](../.specify/memory/constitution.md)

## 2 de diciembre de 2026 | Enmienda de arquitectura, calidad y versionamiento

Ampliamos la constitución a la versión 1.1.0. Detallamos las responsabilidades de React y del monolito modular de Express, la validación en ambos límites y el uso de estados HTTP semánticos con mensajes amigables. Fijamos `spec.md` como fuente de verdad y el deber de detener la implementación ante contradicciones o fallas lógicas. Definimos prelanzamientos `alpha` para `integration`, candidatos `rc` para `laboratory` y un incremento SemVer estable para cada publicación en `main`. Verificamos los estados contra RFC 9110, la secuencia de versiones y las referencias del documento. Queda pendiente configurar el flujo efectivo de promoción por ambiente. [Constitución](../.specify/memory/constitution.md)

## 2 de diciembre de 2026 | Integración de Spec Kit con Codex

Elegimos Codex como única integración de Spec Kit. El contrato del cambio es que `specify integration status` devuelva `OK` con `codex` como única integración y que Codex detecte las nueve skills en `.agents/skills/`, incluida `$speckit-specify`. Deben conservarse la constitución, las especificaciones y el código de la aplicación.

Ejecutamos `specify integration switch codex`. Spec Kit reemplazó las skills de Copilot por las de Codex y actualizó las referencias de sus scripts y plantillas al prefijo `$`. El diagnóstico devolvió `OK` y el servidor de Codex detectó las nueve skills. Verificamos el catálogo de flujos, la sintaxis Bash, el formato `$speckit-plan` y la integridad de la constitución, las especificaciones y el código de la aplicación.

## 2 de diciembre de 2026 | Alcance funcional y criterios de reserva

Actualizamos con `$speckit-specify` la especificación existente de reservas. El pago se simula con una tarjeta ficticia de crédito o débito y el boleto con el código de reserva se muestra dentro de la aplicación. Quedan fuera las pasarelas de pago, los cobros reales y las notificaciones externas. Fijamos la liberación tras 3 minutos sin editar el formulario, con un máximo absoluto de 10 minutos desde la concesión. La búsqueda rechaza fechas pasadas y tanto la consulta como la selección de vuelos verifican la fecha y la hora de salida, también en el panel de ocupación.

Alineamos el contrato de HU-02 y los planes de búsqueda, ocupación y TDD. Revisamos 4 historias, 11 requisitos y 16 de 16 controles de calidad de la especificación. Comprobamos que Spec Kit localiza `docs/specs/reservas-vuelos/spec.md` como especificación activa. Siguen para el diseño el registro de ediciones de pago, la titularidad del bloqueo, la reconexión y la representación temporal de las salidas. [Especificación](specs/reservas-vuelos/spec.md) · [Lista de calidad](specs/reservas-vuelos/checklists/requirements.md)

## 2 de diciembre de 2026 | Aclaraciones de búsqueda y confirmación

Registramos cuatro decisiones con `$speckit-clarify`. La búsqueda interpreta el día en la zona horaria del aeropuerto de origen. La confirmación se rechaza después de la salida, incluso con bloqueo vigente. La sesión titular puede continuar desde otra pestaña o tras recargar con los plazos originales. Si el bloqueo venció cuando el servidor verifica la confirmación, la solicitud se rechaza aunque haya llegado antes del plazo.

Alineamos el contrato de HU-02, la arquitectura y el plan de pruebas con los cuatro criterios. La lista de calidad se mantuvo en 16 de 16 controles. Quedan para planificación la representación de los horarios, el mecanismo de identificación de la sesión, la coordinación de la verificación con el vencimiento, el registro de ediciones y la sincronización al reconectar. [Aclaraciones](specs/reservas-vuelos/spec.md#clarifications) · [Plan TDD](specs/reservas-vuelos/plan-tdd.md)

## 2 de diciembre de 2026 | Plan de implementación y validación TDD

Ejecutamos `$speckit-plan` sobre la especificación activa. Documentamos una cola FIFO por asiento y transacciones de PostgreSQL, plazos verificables con reloj controlado, titularidad por sesión del navegador, fechas en UTC con zona del origen y sincronización SSE con lectura después de reconectar. Generamos la investigación, el modelo de datos, los contratos HTTP, SSE y de vistas, y la guía de inicio. [Plan de implementación](specs/reservas-vuelos/plan.md)

Revisamos el diseño contra los seis principios de la constitución y asociamos los 12 requisitos a las pruebas. Las dos variantes de HU-02.3 fallaron en la lectura inicial con el `501` esperado y Playwright detectó nueve casos de navegador. Los primeros cambios de implementación deberán llevar esa lectura y el orden de prioridad a verde. Quedan para el despliegue la cuenta, región, dominio y promoción por ambiente. [Guía TDD](specs/reservas-vuelos/quickstart.md)

## 2 de diciembre de 2026 | Desglose de implementación por historia

Verificamos que `integration` incluía el plan del PR #49 y creamos `codex/reservas-tasks` desde el commit `2a86a4e`. Ejecutamos `$speckit-tasks` sobre la especificación activa. El resultado contiene 46 tareas en siete fases, con pruebas primero en cada historia, dependencias y diez oportunidades de trabajo en paralelo. Comprobamos el formato, la trazabilidad de los 12 requisitos y las citas de los 27 campos del modelo. El primer incremento es HU-02, con las dos variantes de HU-02.3 como punto de partida. [Tareas](specs/reservas-vuelos/tasks.md)

## 2 de diciembre de 2026 | Planificación de las tareas en GitHub Projects

Incorporamos T001 a T046 como issues del tablero, con un enlace desde cada issue a su tarea en la rama de trabajo. Agrupamos las tareas de cada historia bajo los issues de trabajo existentes. Añadimos el campo **Inicio estimado** y usamos **Entrega estimada** como fecha de fin. La programación simulada abarca del 2 al 18 de diciembre y toma como referencia las fechas vigentes de cada historia en el tablero. Usamos `festem200` como cuenta asignable de seguimiento y distribuimos el trabajo en el campo **Responsable simulado**. [Tablero](https://github.com/users/festem200/projects/2)

Verificamos las 46 tarjetas con estado `Todo`, ambas fechas y sus asignaciones. El reparto simulado quedó en 25 tareas para Desarrollador 1, 16 para Desarrollador 2 y 5 para Liderazgo técnico. La entrega estimada de HU-02 se mantiene el 7 de diciembre según el tablero.

## 2 de diciembre de 2026 | Criterios de ciberseguridad

Documentamos la denegación de inventario (OWASP OAT-021), DoS y los controles de titularidad, integridad de reservas, sesión, validación, protección de datos y operación. Vinculamos la evidencia esperada con TDD y el checklist de salida. Los umbrales de frecuencia, las cuotas de bloqueo y WAF quedan como decisiones de diseño. [Criterios de seguridad](seguridad.md)

## 2 de diciembre de 2026 | Diagramas de diseño para revisión

Preparamos los diagramas del monolito modular y el modelo lógico PostgreSQL. [Diagramas](diagrams/README.md)


Exportamos los tres archivos con draw.io y revisamos visualmente sus PNG. Validamos las referencias de las celdas en XML, las imágenes y los enlaces locales de los documentos de diseño. El incremento queda listo para revisar antes de implementar.

## 2 de diciembre de 2026 | Preparación de la implementación

Las dos variantes de HU-02.3 fallaron en la lectura del mapa con `501`, como exige la fase roja de T001. Fijamos las dependencias de Express, PostgreSQL, React, TypeScript y Vite, añadimos la configuración ESM y comprobamos `npm run typecheck` y la detección de las nueve pruebas de Chromium. T001 y T002 quedan verificadas. El siguiente incremento conecta la persistencia, la sesión y el adaptador de pruebas. [Tareas](specs/reservas-vuelos/tasks.md)

## 2 de diciembre de 2026 | Persistencia, sesión y entorno de pruebas

Verificamos el rojo de persistencia y sesión. PostgreSQL 18.7 pasó las restricciones de referencias, estados y unicidad, y la aplicación concurrente de migraciones. La sesión firmada conservó la identidad del navegador y rechazó escrituras sin credencial válida o con otro origen. Express sirvió el HTML compilado y el adaptador sembró un esquema aislado por escenario. Queda pendiente la lectura funcional del mapa y el inicio de pago. [Tareas T003 a T011](specs/reservas-vuelos/tasks.md)

## 2 de diciembre de 2026 | MVP de bloqueo en dos sesiones

Con el adaptador activo, el rojo inicial de la lectura fue `404`. Tras implementar el mapa, ambas variantes llegaron al registro pendiente del inicio de pago. La cola por asiento y la transacción con bloqueo de fila hicieron pasar los dos órdenes de HU-02.3. Las lecturas de disponibilidad y ocupación usan la misma instantánea de inventario. Adelantamos la lectura de totales para verificar que HU-02.1 conserva la ocupación al seleccionar.

Pasaron 14 pruebas de Node para prioridad, sesión de actividad, reinicio, plazos, SSE y reductor, y cuatro casos de Chromium para selección provisional, bloqueo y liberación sin recarga. La siguiente historia implementa la continuación del pago y la confirmación. [Tareas T012 a T024](specs/reservas-vuelos/tasks.md)

## 2 de diciembre de 2026 | Pago simulado y boleto

Reproducimos el rojo de continuación, confirmación y obtención del boleto. La confirmación comprueba titularidad, salida y vigencia después del bloqueo de fila. Crea la reserva y consume el bloqueo dentro de la misma transacción. La respuesta privada de bloqueo terminado incluye el vuelo para regresar al mapa, incluso desde un enlace directo.

Pasaron nueve pruebas de Node de pago, actividad y concurrencia, y siete casos de Chromium de HU-02 y HU-03. El navegador conservó el plazo al recargar o abrir otra pestaña. En ambos tipos de tarjeta, los avisos de actividad enviaron un cuerpo vacío y la confirmación envió solo el indicador ficticio. Las solicitudes observadas durante el pago usaron el origen de la aplicación. [Tareas T025 a T031](specs/reservas-vuelos/tasks.md)

## 2 de diciembre de 2026 | Búsqueda con calendario de origen

Reproducimos el rojo de filtros, zona de origen y canal general. Las consultas usan la zona del aeropuerto para la fecha y comparan la salida y el reloj como instantes. La lista recupera los resultados vigentes tras cada cambio por SSE. Si la salida pasó después de buscar, el mapa indica que se debe elegir otro vuelo.

Pasaron tres casos de API y cuatro de Chromium, incluidos los cambios a retrasado, cancelado y agotado con los mismos filtros y sin recargar. Queda pendiente integrar el selector del panel y probar su recuperación de conexión. [Tareas T032 a T037](specs/reservas-vuelos/tasks.md)

## 2 de diciembre de 2026 | Panel de ocupación y reconexión

La lista de vuelos consultables falló con `404` en el rojo. La lectura de totales ya pasaba porque el MVP la necesitaba para comprobar la selección provisional. Agregamos la navegación del panel, el selector y los totales del vuelo activo. Ajustamos la asociación de la etiqueta del selector y repetimos la suite en Chromium.

Pasaron seis casos de API y cuatro de Chromium. Se comprobaron las tres transiciones, un bloqueo ocurrido durante el corte de SSE, el cambio de vuelo sin recarga y el rechazo del acceso directo a un vuelo que ya salió. [Tareas T038 a T042](specs/reservas-vuelos/tasks.md)

## 2 de diciembre de 2026 | Validación local de la demo

Configuramos la carga idempotente de vuelos, la compilación de React y el arranque de Express con PostgreSQL. Reproducimos y corregimos la pérdida de reconexión tras un `503` transitorio. Revisamos los errores públicos y el alcance del pago ficticio. La demo se ejecutó con una base distinta de la de pruebas. En dos contextos de Chromium se comprobó búsqueda, selección, bloqueo, pago, boleto y ocupación. La revisión adaptable incluyó 375, 768, 1024 y 1440 píxeles.

Node.js 24 y PostgreSQL 18.7 ejecutaron 31 pruebas de Node y 15 de Chromium en verde. También pasaron TypeScript, la compilación y la auditoría de dependencias de producción. La versión candidata de integración es `0.1.0-alpha.1`. Sigue la comprobación de su imagen y la preparación de evidencia de la demo. [Guía de inicio](specs/reservas-vuelos/quickstart.md)

## 2 de diciembre de 2026 | Evidencia de la imagen candidata

Construimos `v0.1.0-alpha.1` para Linux x86-64 desde el commit integrado del PR #105 y cotejamos su digest con el manifiesto local. Reemplazamos el contenedor sobre PostgreSQL persistente. La pestaña titular mantuvo su cookie y el plazo original, la sesión ajena recibió `404` y el panel reconectó. La confirmación posterior mostró el boleto y actualizó los totales sin recarga.

Cotejamos el checklist con el arranque, el recorrido en dos sesiones y la documentación obligatoria. Queda preparada la evidencia de T046.

## 2 de diciembre de 2026 | Calendario mensual de la demo

Ampliamos la carga de vuelos ficticios de Bogotá a Medellín para ofrecer diariamente salidas a las 08:30, 12:00 y 17:15, hora de Bogotá. El comando acepta un mes explícito y usa el mes actual de Bogotá si se ejecuta sin argumentos. Se conservó la opción de Cartagena del día siguiente.

La prueba primero reprodujo que el cargador anterior cubría un solo día. En verde verificamos 93 salidas para los 31 días de diciembre, nueve asientos por vuelo y conservación de estados y reservas tras volver a cargar el mes. Cargamos la base local y verificamos en Chromium las tres salidas del 15 y el 31 de diciembre y el acceso al mapa. Pasaron 32 pruebas de Node, 15 de Chromium y la comprobación de tipos. [Guía de inicio](specs/reservas-vuelos/quickstart.md) · [Seguimiento](https://github.com/festem200/davKata-ReservasVuelos/issues/107)

## 2 de diciembre de 2026 | Alcance nacional y datos de la demo

Actualizamos con `$speckit-constitution` la constitución a 1.2.0. El principio VII limita las reservas a vuelos dentro de Colombia y deja las millas fuera del flujo. Establece que las opciones de búsqueda identifiquen aeropuertos y rutas del catálogo, que los iconos acompañen etiquetas visibles y que las promociones simuladas se identifiquen como tales. [Constitución](../.specify/memory/constitution.md#vii-mantener-un-catálogo-nacional-y-una-búsqueda-comprensible)

Verificamos que la fuente histórica de Aerocivil incluye códigos, nombres y ciudades de los aeropuertos, y registra trayectos nacionales desde Bogotá hacia Rionegro (MDE), Cali, Cartagena, Barranquilla y Santa Marta. Sus metadatos indican la licencia CC BY-SA 4.0. El catálogo puede tomar esas referencias y documentar su procedencia. Los horarios, tarifas y cupos de la kata se identificarán como simulados. [Tráfico origen-destino](https://www.datos.gov.co/d/gb6w-ynu4)

La revisión comprobó la versión, los seis principios anteriores, la fecha de ratificación y la estructura de la constitución. Quedan para la especificación los selectores de origen y destino, los criterios de carga del catálogo y de los vuelos, y el contenido editorial con imágenes de destinos y promociones de ejemplo.

## 2 de diciembre de 2026 | Diseño de la experiencia nacional de reserva

Ampliamos las cuatro historias con el buscador de aeropuertos colombianos, selección de vuelos de ida y regreso, pasajeros ficticios, cabina por tramo, pago simulado y boletos. El panel administrativo pasa a exigir sesión y muestra el estado de cada plaza y sus totales en vivo. El diseño conserva la prioridad de llegada y aplica el bloqueo y la confirmación del viaje de forma atómica. [Especificación](specs/reservas-vuelos/spec.md) · [Plan](specs/reservas-vuelos/incrementos/experiencia-nacional/plan.md)

Definimos el modelo lógico, los contratos de vistas y datos, y 31 tareas de TDD para el incremento. El backlog T055 a T085 queda junto a los artefactos nuevos y separado de las tareas de convergencia del incremento original. Los datos de prueba incluyen cuatro aeropuertos, seis trayectos, ocho salidas simuladas, dos cabinas y dos pasajeros ficticios. Pasaron siete comprobaciones de esos datos. La especificación contiene 22 requisitos, nueve criterios medibles y los 16 controles de calidad revisados. [Tareas](specs/reservas-vuelos/incrementos/experiencia-nacional/tasks.md) · [Validación](specs/reservas-vuelos/incrementos/experiencia-nacional/quickstart.md)

El siguiente avance implementa las migraciones, el flujo de compra y la sesión administrativa, y ejecuta las pruebas del recorrido sobre la aplicación.

## 2 de diciembre de 2026 | Publicación de tareas en GitHub Projects

Publicamos T055 a T085 como los issues #110 a #140 y verificamos las 31 tarjetas abiertas en `Todo`. Cada issue enlaza a su tarea del incremento y, cuando aplica, a la historia de usuario correspondiente. [Tablero](https://github.com/users/festem200/projects/2/views/1) · [Tareas del incremento](specs/reservas-vuelos/incrementos/experiencia-nacional/tasks.md)

## 2 de diciembre de 2026 | Calendario de vuelos para la sustentación

Comprobamos en la demo local tres salidas diarias de Bogotá a Medellín del 3 al 31 de diciembre. En Chromium elegimos un vuelo del 31 y abrimos su mapa. Las otras cinco rutas de referencia no alcanzaron tres salidas diarias en las fechas consultadas.

FR-023 y SC-010 fijan un mínimo de tres horarios simulados, con cupo inicial para dos pasajeros, por día y por cada uno de los seis trayectos durante todo diciembre de 2026. Precisamos la prueba de recarga, el trabajo del cargador y la validación en navegador en T056, T063 y T084. La ampliación queda pendiente de implementar. [Especificación](specs/reservas-vuelos/spec.md#functional-requirements) · [Carga mensual en GitHub](https://github.com/festem200/davKata-ReservasVuelos/issues/117)

## 2 de diciembre de 2026 | Catálogo, calendario y borradores

El rojo de migración encontró que faltaban las posiciones de asiento. El del calendario mostró que Medellín a Bogotá no tenía salidas. El del contrato detectó rutas de catálogo y borrador sin implementar. Las migraciones añadieron cabinas, pasajeros y borradores sin cambiar las claves existentes. La prueba conserva una reserva de una versión anterior y verifica el aislamiento entre compradores.

La carga de diciembre generó 558 salidas de seis trayectos. Dos recargas en paralelo mantuvieron las claves, estados y reservas. En la base local de demo se insertaron 465 salidas nuevas. Pasaron 35 pruebas de Node y la comprobación de tipos. Quedan la portada y el cierre del recorrido de HU-01, la selección de cabina, el pago agrupado y el panel protegido. [Tareas del incremento](specs/reservas-vuelos/incrementos/experiencia-nacional/tasks.md)

## 2 de diciembre de 2026 | Reserva nacional y panel administrativo

HU-01 quedó validada con selección por teclado y pantalla estrecha, búsqueda por ciudad o IATA y validación de la hora de regreso. La portada incorpora dos ilustraciones generadas con ImageGen a partir de escenas editoriales de la ciudad amurallada de Cartagena y el Metrocable de Medellín. La campaña Black Friday está identificada como demostración.

HU-02 y HU-03 comparten una cola de admisión para operaciones individuales y agrupadas. Comprobamos los dos órdenes de llegada, la visualización de la plaza en conflicto, el aviso tras persistir el lote, el vencimiento compartido y la relectura del reloj al confirmar. La compra de ida y regreso para dos pasajeros conserva cuatro asignaciones y dos boletos tras recargar. La confirmación repetida conserva su código y no agrega reservas.

HU-04 tiene una sesión administrativa independiente y un mapa coherente con los tres totales. Las pruebas cubren apertura de enlace privado, autenticación, vencimiento, cierre de suscripción, cambio de vuelo y recuperación tras perder SSE. La credencial de la cuenta se define localmente por ambiente.

Pasaron la comprobación de tipos, 47 pruebas de Node, 20 de Chromium y 7 verificaciones del fixture. El calendario comprobó las 186 combinaciones de ruta y fecha para dos pasajeros. La demo local, en 375, 768 y 1440 píxeles, permitió elegir una de tres salidas del 31 de diciembre, abrir el formulario de pasajeros e ingresar al panel para consultar la cabina del mismo vuelo. La recarga de la demo agregó cero salidas duplicadas. [Guía](specs/reservas-vuelos/incrementos/experiencia-nacional/quickstart.md) · [Tablero](https://github.com/users/festem200/projects/2/views/1)

## 2 de diciembre de 2026 | Distribución adaptable del buscador

La prueba roja reprodujo el cruce de Salida con Regreso y de Regreso con Pasajeros a 1024 píxeles. El buscador ahora usa el ancho de su propio formulario para conservar una o más filas. En ida y regreso agrupa las dos ciudades, las dos fechas y la acción de búsqueda sin comprimir los controles. Las sugerencias se mantienen dentro del ancho del campo. La cabina de seis columnas conserva el pasillo en 320 píxeles.

Chromium verificó ambos tipos de viaje en ocho anchos de 320 a 1920 píxeles, sin controles superpuestos o fuera del formulario. La tarea T084 permaneció en curso hasta comprobar la corrección. [Guía de validación](specs/reservas-vuelos/incrementos/experiencia-nacional/quickstart.md)

## 2 de diciembre de 2026 | Diagnóstico inicial de despliegue

Revisamos el estado de integración, el stack, las migraciones y la configuración. Pasaron instalación, tipos y compilación del frontend. Confirmamos acceso administrativo a GitHub, acceso Owner al proyecto GCP y facturación habilitada. Quedan por acordar región, presupuesto, cuotas y arquitectura de comunicación entre frontend y API. [Diagnóstico](diagnostico-despliegue.md) · [Plan](https://github.com/festem200/davKata-ReservasVuelos/wiki/Plan-de-implementacion)

El ambiente se utilizará durante una jornada. Santiago queda como candidata provisional sujeta a medición de latencia desde Colombia. Se añadió la necesidad de definir responsable, hora de retirada y conservación de evidencia antes de crear recursos. [Diagnóstico](diagnostico-despliegue.md#duración-y-retirada)

Se preparó un primer incremento de Terraform para la red privada y el registro de imágenes. Quedan pendientes el estado remoto, la revisión del plan, GKE, PostgreSQL y la federación de identidad para Actions. La promoción seguirá `feature → integration → laboratory → main`, con producción después de integrar `laboratory` en `main`. [Infraestructura](../infra/README.md)

Se agregó la definición de GKE Autopilot con nodos privados, Cloud NAT y PostgreSQL privado, protegidos contra eliminación accidental donde aplica. Las credenciales y el estado remoto se resuelven antes de aplicar; la configuración por sí sola no despliega la aplicación. [Infraestructura](../infra/README.md)

Se preparó un bucket privado y versionado en Santiago para el estado remoto de Terraform de producción. Falta configurar la identidad federada y revisar el plan de infraestructura antes de aplicarlo.

La configuración de bootstrap define federación OIDC restringida al repositorio y al ambiente `main`, sin llaves persistentes. Aún no se ha aplicado ni se han concedido permisos de despliegue a la cuenta. Terraform valida tanto la infraestructura como la identidad por separado. [Identidad](../infra/bootstrap/README.md)

Se aplicaron la infraestructura y la identidad federada en GCP. GKE y Cloud SQL quedaron activos, con nodos y base de datos privados, y el acceso administrativo al clúster se verificó. Se prepararon permisos acotados para publicar y descargar imágenes y desplegar en Kubernetes; esos permisos requieren promoción y aplicación antes de usar Actions. [Seguimiento](https://github.com/festem200/davKata-ReservasVuelos/issues/149)

Los permisos para publicar imágenes y desplegar en GKE se promovieron hasta `main` y se aplicaron en GCP. Se agregó una comprobación manual y de solo lectura para probar la identidad federada desde el ambiente `main`; no despliega la aplicación. [Seguimiento](https://github.com/festem200/davKata-ReservasVuelos/issues/162)

La comprobación OIDC desde GitHub Actions pasó. Para la demostración sin dominio propio se preparó una IP global y un nombre temporal basado en `sslip.io`; el certificado y la conectividad HTTPS aún deben configurarse y verificarse. [Infraestructura](../infra/README.md)

Se prepararon los manifiestos de una sola réplica, servicio con soporte SSE e ingreso HTTPS con certificado administrado para la demo. La imagen, las credenciales de la base y el certificado deben verificarse antes de desplegar. [Contrato de despliegue](despliegue-demo.md) · [Backend](https://github.com/festem200/davKata-ReservasVuelos/issues/160)

Se preparó un proxy de Cloud SQL con identidad de cargas para cifrar la conexión privada de la aplicación, sin llaves de cuenta de servicio. La cuenta y permisos de la carga requieren promoción y aplicación; el secreto de la aplicación sigue pendiente. [Contrato de despliegue](despliegue-demo.md)

Se verificó la conexión cifrada a Cloud SQL desde GKE con un usuario de aplicación limitado y se retiró el secreto administrativo temporal. La ruta alternativa oficial de la imagen del proxy descargó correctamente tras recibir un 403 en la ruta inicial. [Seguimiento](https://github.com/festem200/davKata-ReservasVuelos/issues/160)

## 2 de diciembre de 2026 | Formulario de pasajeros y mapa de cabina

Simplificamos las etiquetas del formulario de pasajeros a Nombre, Apellidos, Cédula, Correo y Teléfono. La prueba del recorrido conserva la validación de una cédula inválida y vuelve a comprobar el valor guardado al regresar al formulario.

La selección por tramo usa una silueta cenital del avión. En escritorio, la leyenda está a la izquierda y el resumen de vuelo, pasajeros y asiento a la derecha del mapa. En móvil, los controles de pasajero se presentan antes de la cabina. El mapa directo y el panel reutilizan la silueta y dibujan las filas, el pasillo y las plazas configuradas en cada vuelo.

La fase roja encontró la ausencia de orientación en ambos recorridos de selección. En Chromium verificamos la selección con teclado, los estados de plazas y el mapa a 320, 375, 768, 1024 y 1440 píxeles, sin desbordes. [Contrato de vistas](specs/reservas-vuelos/incrementos/experiencia-nacional/contracts/ui.md)

## 2 de diciembre de 2026 | Airbus A320 y acceso de DaviAir

La demo usa la configuración de Airbus A320 de 180 asientos, en 30 filas de seis con un pasillo central. Contrastamos la capacidad con Airbus, Avianca y la ficha de la ruta Medellín a Bogotá de LATAM. La carga local amplió las 561 salidas registradas y una recarga posterior creó cero vuelos y cero ampliaciones. Las pruebas preservaron una reserva y un bloqueo anteriores. [Fuentes y decisión](specs/reservas-vuelos/incrementos/experiencia-nacional/research.md#capacidad-de-la-demo-comercial)

Aplicamos el nombre DaviAir, un símbolo propio de avión y una paleta roja inspirada en Davivienda. El ingreso combina ilustración y formulario en escritorio y prioriza el formulario en móvil. La [imagen del ingreso](../frontend/src/imagenes/ingreso-daviair.jpg) se generó con ImageGen a partir de una escena editorial de un avión comercial blanco, cola carmesí, plataforma mojada y montañas andinas al amanecer.

Comprobamos el acceso al panel, los 180 asientos del inventario y la selección de 30F con el salto de fila en la demo local. Pasaron TypeScript, 48 pruebas de Node y 22 de Chromium. [Cabina comercial](https://github.com/festem200/davKata-ReservasVuelos/issues/150) · [Identidad y acceso](https://github.com/festem200/davKata-ReservasVuelos/issues/152)

## 2 de diciembre de 2026 | Portada DaviAir y transiciones del buscador

La portada pública usa la paleta roja de DaviAir y gradientes en la imagen principal y en las tarjetas de destinos. La [imagen de portada](../frontend/src/imagenes/portada-daviair.jpg) se generó con ImageGen con una escena editorial de un avión blanco de cola carmesí en vuelo sobre los Andes colombianos al atardecer. La aplicación sirve una versión JPEG de 139 KiB.

La prueba roja detectó que el buscador aparecía sin la transición solicitada. Agregamos transiciones CSS de opacidad y posición para el buscador, las sugerencias y los resultados. Con movimiento reducido las vistas aparecen de inmediato. Verificamos la selección con teclado, el cierre de sugerencias con Escape y el foco al abrir los resultados o volver al buscador.

Pasaron TypeScript, 48 pruebas de Node y 23 de Chromium. Probamos ambos tipos de viaje entre 320 y 1920 píxeles y revisamos visualmente la portada local a 375 y 1440 píxeles. [T088 en GitHub](https://github.com/festem200/davKata-ReservasVuelos/issues/157)

## 2 de diciembre de 2026 | Cabina completa en el panel de Ocupación

En escritorio ubicamos el avión a la izquierda y el selector, el trayecto, los horarios, los totales y la leyenda a la derecha. El panel de información se mantiene a la vista en escritorio mientras se recorre la cabina. En móvil, la información aparece antes del mapa. La flecha del selector de vuelo tiene margen propio y deja espacio para el texto. Quitamos **Ir a la fila** del panel de Ocupación.

La prueba inicial registró el desplazamiento interior del mapa y la falta de margen en la flecha. Verificamos 180 plazas en 30 filas, el recorrido hasta 30F con el desplazamiento de la página, el cambio de vuelo y la lectura en vivo. Ajustamos el fuselaje tras comprobar que la última columna se desbordaba a 375 píxeles. Pasaron TypeScript, 48 pruebas de Node y 24 de Chromium. [T089 en GitHub](https://github.com/festem200/davKata-ReservasVuelos/issues/159)

## 2 de diciembre de 2026 | Selección consecutiva y cédulas de pasajeros

Al elegir un asiento, queda activo el siguiente pasajero sin plaza en ese tramo. En el regreso se activa el primer pendiente del regreso. El selector de pasajeros sigue disponible para revisar o cambiar una asignación. La prueba de teclado comprobó que el foco se conserva en la plaza al avanzar.

La fase roja confirmó que el borrador aceptaba cédulas repetidas y permitía bloquear plazas. Ahora el formulario conserva lo digitado y señala el número repetido. Se admite compartir correo o teléfono. Si un borrador anterior ya tenía cédulas repetidas, debe corregirse antes de bloquear asientos. Pasaron TypeScript, 49 pruebas de Node y 24 de Chromium. [T090 en GitHub](https://github.com/festem200/davKata-ReservasVuelos/issues/168)

## 3 de diciembre de 2026 | Selector de fila de la cabina de compra

Retiramos **Ir a la fila** de la cabina de compra y la lógica de salto asociada. Se puede recorrer el mapa con desplazamiento y teclado. Las letras de las columnas permanecen visibles al recorrer las filas.

La prueba inicial encontró el selector dentro del mapa de compra. La versión corregida permitió llegar hasta 30F y elegir la plaza con el teclado a 320 y 1440 píxeles, sin desbordamiento horizontal. Pasaron TypeScript y 24 pruebas de Chromium. [T091 en GitHub](https://github.com/festem200/davKata-ReservasVuelos/issues/177)

## 3 de diciembre de 2026 | Iconos, búsqueda de Ocupación y comprobante de viaje

Añadimos avatares de perfil a la selección de pasajeros e iconos de línea junto a las etiquetas de los formularios y las acciones. La cabina destaca al pasajero activo y conserva su nombre accesible. Ocupación usa el mismo patrón de sugerencias que el buscador público, separa el número del vuelo de la fecha y permite combinar filtros por origen, destino y fecha sin cambiar el vuelo actual hasta hacer una selección. La verificación con Cali mostró que el catálogo de orígenes excluía algunos destinos. El panel y la confirmación consultan ahora ambos tipos de aeropuerto. [Iconos](https://github.com/festem200/davKata-ReservasVuelos/issues/180) · [Filtros](https://github.com/festem200/davKata-ReservasVuelos/issues/184)

Agregamos referencias numéricas de seis dígitos mediante una secuencia compartida y una migración aditiva. Las claves existentes se conservaron y las tres referencias anteriores de la demo quedaron completas y distintas. La confirmación presenta una imagen de DaviAir, horarios de cada tramo y un comprobante que distribuye el total guardado entre los viajeros de tarifa uniforme. La animación del avión respeta movimiento reducido. [Referencias](https://github.com/festem200/davKata-ReservasVuelos/issues/183) · [Confirmación](https://github.com/festem200/davKata-ReservasVuelos/issues/185)

Las pruebas rojas reprodujeron la ausencia de iconos y del comprobante, el selector de vuelo sin escritura y la falta de referencias persistentes. Pasaron TypeScript, 49 pruebas de Node y 26 de Chromium. Revisamos las vistas a 375 y 1440 píxeles y aplicamos la migración en la demo local.

## 3 de diciembre de 2026 | Resumen de compra y acceso de DaviAir

El botón rojo del encabezado muestra **Iniciar sesión** o **Cerrar sesión** según la sesión administrativa. El cierre se ejecuta desde el encabezado y vuelve al ingreso. Retiramos el cierre duplicado de Ocupación. La pestaña del navegador usa el mismo símbolo de avión que la marca. [Icono de pestaña](https://github.com/festem200/davKata-ReservasVuelos/issues/194) · [Acceso administrativo](https://github.com/festem200/davKata-ReservasVuelos/issues/198)

Los resultados presentan un banner con la imagen de Cartagena o Medellín cuando corresponde y la ilustración de DaviAir para los demás destinos. Las opciones identifican salida, llegada, duración, vuelo y tarifa. El formulario de pasajeros muestra los vuelos elegidos. Al cambiar un horario, se precarga la búsqueda del tramo y se conservan los campos digitados y las elecciones compatibles. [Resultados](https://github.com/festem200/davKata-ReservasVuelos/issues/195) · [Vuelos elegidos](https://github.com/festem200/davKata-ReservasVuelos/issues/196)

El pago agrupado presenta un resumen ilustrado por tramo con fechas, pasajeros, asientos e importes. Los plazos y el total simulado en COP tienen espacios propios. Se simplificaron las etiquetas de tarjeta en ambos recorridos. [Etiquetas](https://github.com/festem200/davKata-ReservasVuelos/issues/191) · [Resumen](https://github.com/festem200/davKata-ReservasVuelos/issues/192)

Las pruebas iniciales identificaron la ausencia de estos controles y del archivo accesible del icono. Pasaron TypeScript, 49 pruebas de Node y 27 de Chromium. Revisamos el pago a 375 y 1440 píxeles, los resultados de Bogotá a Cartagena con tres horarios, la vista de pasajeros y el encabezado con sesión activa. El incremento queda preparado para verificación en laboratorio después de integrar el cambio. [Contrato de vistas](specs/reservas-vuelos/incrementos/experiencia-nacional/contracts/ui.md)

## 3 de diciembre de 2026 | Regresos de la demo y selector de tarjeta

La consulta de Cali a Bogotá respondía con un error de destino porque faltaba el trayecto inverso en el catálogo. Cartagena a Medellín tenía la misma brecha. Se añadieron ambos trayectos al catálogo y al calendario simulado, con tres salidas diarias por sentido para los cuatro pares de ciudades. La recarga de diciembre agregó 186 salidas a la demo local y la repetición agregó cero. Comprobamos que el regreso de Cali a Bogotá del 17 de diciembre permite elegir un horario y llegar a Pasajeros con los dos vuelos. [T102](https://github.com/festem200/davKata-ReservasVuelos/issues/200)

WebKit mostraba el selector de tarjeta a 23 píxeles de alto. Ahora comparte el borde y el foco de los campos del formulario y la flecha del selector de Ocupación. En WebKit, el selector y el campo de número de tarjeta midieron 44 píxeles a 375 y 1440 píxeles de ancho. Validamos crédito y débito. [T103](https://github.com/festem200/davKata-ReservasVuelos/issues/201)

Pasaron TypeScript, la compilación, 49 pruebas de Node, 7 verificaciones del fixture, 29 pruebas de Chromium y 5 de WebKit. La base de demo de cada ambiente debe cargar el calendario actualizado para ofrecer los dos regresos nuevos. [Guía de validación](specs/reservas-vuelos/incrementos/experiencia-nacional/quickstart.md)

## 3 de diciembre de 2026 | Preparación de la promoción a laboratorio y producción

Antes de la promoción, la demo pública respondió con HTTP 400 al consultar Cali a Bogotá para el 17 de diciembre. El despliegue puede cargar el calendario del mes solicitado por `DEMO_CALENDAR_MONTH` después del rollout, usando el contenedor publicado y la conexión de la aplicación. La verificación de la promoción incluye consultar los regresos por HTTPS después de la carga. [Contrato de despliegue](despliegue-demo.md) · [Promoción a laboratorio](https://github.com/festem200/davKata-ReservasVuelos/pull/203)

Incluimos el formato de vencimiento en la misma promoción. La prueba inicial reprodujo que digitar `09` dejaba el campo sin separador. En Chromium y WebKit verificamos el formato `MM/AA` en pago individual y agrupado, y en el recorrido agrupado comprobamos también el retroceso y la validación del mes. [T104](https://github.com/festem200/davKata-ReservasVuelos/issues/204)

## 3 de diciembre de 2026 | Código de seguridad y final de la cabina

El código de seguridad se enmascara al digitar en los pagos simulados. El campo conserva el teclado numérico y la validación de tres o cuatro dígitos. La prueba inicial encontró un campo de texto visible. [T105](https://github.com/festem200/davKata-ReservasVuelos/issues/207)

La cabina de compra presenta las 30 filas en el desplazamiento de la página. En escritorio la lista de pasajeros de un grupo grande tiene un límite de altura, de modo que el panel no prolonga el espacio debajo de la cola. Verificamos con diez pasajeros, a 320 y 1440 píxeles, que se puede llegar a la última fila con el teclado y seleccionar 30F. También comprobamos la cabina del panel de Ocupación. Pasaron TypeScript, 29 pruebas de Chromium y las tres pruebas enfocadas en WebKit. [T106](https://github.com/festem200/davKata-ReservasVuelos/issues/208)

## 3 de diciembre de 2026 | Documentación del uso de inteligencia artificial

Reorganizamos la documentación para explicar el uso de IA desde el levantamiento y el análisis hasta la especificación SDD, la planeación en GitHub, la preparación de pruebas TDD, la implementación, la infraestructura y la documentación continua. Añadimos el criterio de selección de Sol para especificación y análisis, y Luna para implementación, aclarando que el repositorio no registra tokens ni cifras de facturación. Se enlazó el mapa de skills de desarrollo y se conservaron ejemplos de prompts sin intentar reproducir la lista completa. [Uso de IA](ia.md) · [Mapa de skills](skills-desarrollo.md)

## 3 de diciembre de 2026 | Implementación de las tareas de convergencia

El pago individual revalida el vuelo después de adquirir los bloqueos de base de datos. La búsqueda marca el campo rechazado y vuelve al tramo que debe cambiarse. El mapa informa al comprador cuando pierde su selección. Al vencer un bloqueo agrupado, su titular puede retomar la selección en un borrador nuevo con los mismos pasajeros si los vuelos siguen habilitados.

El control local de la demo cambia el estado del vuelo desde el servidor. Se comprobó con `npm start` que retraso, cancelación y agotamiento se reflejan en la búsqueda sin recargar. El catálogo registra 2024 como el período consultado en el conjunto oficial de tráfico aéreo. Los datos de demostración conservan tres salidas por ruta y sentido el 31 de diciembre.

Pasaron TypeScript, 56 pruebas de Node, 38 de Chromium y el análisis de sintaxis de GitHub Actions. La comprobación local de publicación conservó el digest al copiar un archivo OCI. Los flujos de publicación quedan listos para verificar las versiones alpha, rc y estable, y el digest de laboratorio y producción. [Tablero de la kata](https://github.com/users/festem200/projects/2)

## 3 de diciembre de 2026 | Publicación y verificación en GKE

`integration` publicó `v0.1.0-alpha.2`, `laboratory` publicó `v0.1.0-rc.1` y `main` publicó `v0.1.0`. La candidata y la versión desplegada registran el mismo digest `sha256:aa55bc9cf74982a2aad542156b555be86d901b10dff4cd1aec6b77f061d3be90`. También pasaron 13 pruebas de WebKit para búsqueda y pago. [Integración](https://github.com/festem200/davKata-ReservasVuelos/actions/runs/47060703785) · [Laboratorio](https://github.com/festem200/davKata-ReservasVuelos/actions/runs/47060999164) · [Producción](https://github.com/festem200/davKata-ReservasVuelos/actions/runs/47061441773)

Dos sesiones independientes observaron el bloqueo de 30F en el vuelo L101 del 31 de diciembre antes del reemplazo. El rollout terminó a las 07:55:23 UTC. HTTPS presentó respuestas 502 intermitentes. Ambas sesiones reconectaron por SSE sin recargar. Cuando el titular volvió a consultar el bloqueo, recibió HTTP 409 y el inventario mostraba el asiento disponible. La continuidad del bloqueo tras el reemplazo queda pendiente.

Una vez estabilizado HTTPS, se comprobaron tres regresos elegibles de Cali a Bogotá para el 31 de diciembre. Con un bloqueo nuevo, la segunda sesión vio el cambio en vivo y no pudo consultar el bloqueo del titular. [T118](https://github.com/festem200/davKata-ReservasVuelos/issues/223)

## 3 de diciembre de 2026 | Sustentación interactiva en el repositorio

Incorporamos la sustentación interactiva y sus evidencias al repositorio para compartirlas desde la misma rama que el resto de la entrega. En Chromium se verificaron el reloj, la navegación desde Spec Kit a Planeación y la reproducción de los siete videos. El paso a producción usa la versión de parche `v0.1.1`. [Sustentación](sustentacion/Sustentacion-Reservas-vuelos.html)

## 3 de diciembre de 2026 | Alta del operador de DaviAir en producción

El panel de Ocupación de producción respondió por HTTPS y rechazó la credencial de la demo local. Se preparó el flujo manual para crear `admin-daviair` con una credencial propia de producción. La primera prueba reprodujo la falta del modo de alta. Con `--solo-crear`, el primer registro se autentica y el segundo intento devuelve un error sin cambiar la credencial guardada. Pasaron TypeScript, 57 pruebas de Node y la validación de GitHub Actions. La creación y la prueba por HTTPS se ejecutan después de promover `v0.1.2`. [Procedimiento](despliegue-demo.md#cuenta-administrativa-de-demostración)

## 3 de diciembre de 2026 | Video conjunto de ocupación para HU-04

Grabamos una sola secuencia con dos sesiones del prototipo en una base local aislada. El cliente seleccionó 12A e inició el pago; el panel de administración del mismo vuelo cambió de 180 disponibles y 0 bloqueados a 179 disponibles y 1 bloqueado. Agregamos la toma conjunta a HU-04. En HU-02 reemplazamos las tres reproducciones separadas por el video funcional completo de KataVideo1 y conservamos el simulador didáctico de 201 y 409. El cierre ahora presenta la experiencia para un rol de líder técnico y la hora del tablero coincide con la diapositiva.

La vista previa confirmó la reproducción de HU-02 y HU-04, las rutas locales de todos los medios, la navegación a las 12 escenas y la ausencia de errores de JavaScript. Pendiente: ninguno.


## 3 de diciembre de 2026 | Video de HU-02 sin audio

Retiramos la pista de audio del MP4 de HU-02 sin recodificar el video. La duración se conserva en 94,93 segundos y la reproducción mantiene únicamente la pista H.264.

## 3 de diciembre de 2026 | Seguimiento de milestones en la sustentación

Añadimos después de GitHub Projects una diapositiva que explica cómo Milestones agrupa issues por fase y resume su avance. La captura muestra seis hitos; usamos Backend en Kubernetes, con tres de cuatro issues cerradas, como ejemplo. Planeación por ambiente conserva dos minutos y la sustentación sigue cerrando en el minuto 25.

La vista previa comprobó que la captura carga, la nueva diapositiva aparece entre tablero y ruta a producción, la navegación tiene 13 escenas, las marcas de tiempo coinciden y no hay errores de JavaScript. Pendiente: ninguno.


## 3 de diciembre de 2026 | Preparación de la sustentación para compartir

Sincronizamos la versión actual de la presentación con los recursos de video, agregamos los diagramas de arquitectura e infraestructura que faltaban en la copia del repositorio y dejamos las credenciales fuera de la versión compartible. La presentación indica que el acceso de evaluación se entrega por un canal privado.

El paquete ocupa aproximadamente 11 MB y sus referencias locales están completas. Tras integrar el PR #234, configuramos GitHub Pages desde `integration` y `/docs`. Verificamos el build en estado `built`, la ruta pública con HTTP 200 y los recursos de video y diagramas con HTTP 200. La contraseña de administración no está publicada. Pendiente: ninguno.


## 3 de diciembre de 2026 | Retiro del botón Guion

Quitamos el botón Guion y el cuadro de diálogo asociado del pie de la presentación, manteniendo las notas internas de cada escena. Dejamos el control de pantalla completa y la navegación. El PR #236 quedó integrado y la versión pública responde con HTTP 200; comprobamos que conserva las 13 escenas y no presenta errores de JavaScript. Pendiente: ninguno.
