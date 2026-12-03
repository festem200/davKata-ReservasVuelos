# Especificación técnica y plan de desarrollo

Este borrador traduce la [especificación funcional](spec.md) en reglas técnicas y verificaciones para la implementación. Las secciones 4 a 7 del enunciado sirven de referencia para la arquitectura y la entrega.

## Reglas técnicas

El estado de un asiento se identifica dentro de su vuelo. El servidor debe resolver las solicitudes concurrentes y aceptar como máximo un bloqueo activo o una reserva confirmada para ese asiento, según su estado. Las métricas de ocupación deben corresponder al estado de los asientos del vuelo.

| Estado actual del asiento | Operación | Estado resultante |
| --- | --- | --- |
| Disponible | El cliente selecciona el asiento en el mapa. | Disponible. |
| Disponible | El servidor acepta el inicio del pago. | Bloqueado. |
| Bloqueado | Se alcanzan 10 minutos desde el bloqueo sin confirmar la reserva. | Disponible. |
| Bloqueado | Se cumple el criterio de inactividad sin confirmar la reserva. | Disponible. |
| Bloqueado | Se verifica la confirmación con el bloqueo vigente de la sesión titular y la hora de salida del vuelo aún no ha pasado. | Ocupado. |

El servidor cuenta los 10 minutos desde que acepta el inicio del pago. Cada cambio efectivo de disponibilidad actualiza el mapa de asientos y la vista de ocupación. Los cambios de estado del vuelo actualizan la lista de resultados.

El servidor comprueba la elegibilidad del vuelo al listar, consultar, seleccionar o confirmar una reserva. La fecha de búsqueda se valida respecto al día actual en la zona horaria del aeropuerto de origen. El instante de salida se compara con el momento actual, incluidas las salidas anteriores del mismo día. Una confirmación posterior a la salida se rechaza aunque el bloqueo siga vigente. [Regla de consulta](spec.md#hu-01-buscar-vuelos) · [Regla de confirmación](spec.md#hu-03-confirmar-una-reserva)

## Contrato preliminar del primer incremento

El [contrato de HU-02](contrato-hu-02.md) fija las rutas, las respuestas del inicio de pago y el evento de disponibilidad que usaremos en las pruebas.

| Acción | Comportamiento esperado |
| --- | --- |
| Abrir o recuperar la conexión del mapa. | El cliente obtiene del servidor el estado vigente de los asientos del vuelo y recibe los cambios posteriores. |
| Seleccionar un asiento. | El cliente guarda la selección provisional y el estado compartido del asiento sigue disponible. |
| Iniciar el pago. | Si el asiento está disponible, el servidor registra el bloqueo y devuelve el plazo de vencimiento al comprador. Si ya está bloqueado u ocupado, devuelve el estado vigente para que el cliente pueda elegir otro asiento. |
| Liberar un asiento. | El servidor libera el bloqueo pendiente que haya vencido o cumpla el criterio de inactividad y comunica que el asiento está disponible. |

La comprobación de disponibilidad y el registro del bloqueo deben resolverse como una sola operación. El servidor publica los cambios después de registrarlos y envía a las sesiones del vuelo el identificador del asiento y su nuevo estado. La liberación debe comprobar que corresponde al mismo bloqueo que la originó, de modo que una liberación atrasada conserve cualquier bloqueo posterior.

## Prioridad de solicitudes

El servidor registra el orden de recepción de las solicitudes de **Iniciar pago** que compiten por el mismo asiento del mismo vuelo. Si el asiento está disponible, la primera solicitud válida en ese orden obtiene el bloqueo. Mientras ese bloqueo esté vigente, la respuesta de la solicitud posterior indica que el asiento está bloqueado y permite que el cliente actualice el mapa de inmediato y pida al usuario que elija otro. El servidor también difunde el bloqueo a las demás sesiones en tiempo real.

## Primer incremento

Validar el flujo con un vuelo de prueba en dos sesiones independientes (HU-02).

1. Ambas sesiones seleccionan el mismo asiento y lo siguen viendo disponible.
2. Las dos pulsan **Iniciar pago** por el mismo asiento. Comprobar que continúa al pago la sesión cuya solicitud válida llegó primero al servidor. La otra recibe el aviso, ve el asiento bloqueado y puede elegir otro. Repetir con el orden de recepción invertido y verificar que cambia la sesión que obtiene el bloqueo. En ambos casos queda un solo bloqueo activo y el mapa se actualiza sin recargar la página.
3. Sin confirmación, comprobar por separado la liberación a los 10 minutos desde la concesión y la liberación anticipada a los 3 minutos sin editar el formulario de pago. En ambos casos, las dos sesiones vuelven a ver el asiento disponible y una de ellas puede iniciar un nuevo pago.

### Tareas del primer incremento

- [x] Especificar la lectura del mapa, el inicio de pago y el evento de disponibilidad del primer incremento.
- [x] Escribir la prueba de prioridad por llegada en ambos órdenes y verificar la fase roja.
- [ ] Preparar el modelo de un vuelo de prueba y sus asientos, con el estado y el vencimiento de cada bloqueo, e implementar el inicio de pago para hacer pasar la prueba.
- [ ] Conectar el mapa a los cambios en tiempo real y comprobar que ambas sesiones ven el bloqueo y la liberación sin recargar.
- [ ] Incorporar la liberación por inactividad según FR-006, con el contador de 3 minutos y el límite absoluto de 10 minutos.

## Desarrollo guiado por pruebas

Aplicaremos **TDD** a los criterios de aceptación que salgan de SDD. Para cada comportamiento, escribiremos primero una prueba y comprobaremos que falla por el motivo esperado. Luego implementaremos el cambio mínimo para que pase y refactorizaremos con las pruebas en verde. [Ciclo de TDD](https://martinfowler.com/bliki/TestDrivenDevelopment.html)

El [plan funcional de TDD](plan-tdd.md) relaciona los criterios con sus pruebas y fija el orden del primer incremento.

| Nivel | Primeros casos |
| --- | --- |
| Dominio | Selección provisional, bloqueo vigente y vencimiento a los 10 minutos con un reloj controlado. |
| Integración del backend | Dos solicitudes por un asiento, prioridad por recepción, un solo bloqueo persistido y aviso para la segunda sesión. |
| De extremo a extremo | Dos sesiones de navegador ven el asiento bloquearse y volver a estar disponible sin recargar. |

## Decisiones de diseño pendientes

- Completar el modelo de datos y el mecanismo para identificar la sesión titular del bloqueo, a partir del [diseño del primer incremento](../../architecture.md#propuesta-para-el-primer-incremento) y de FR-012.
- Completar los contratos de las historias restantes y la sincronización de HU-02 al reconectar SSE.
- Precisar cómo se registra el orden de llegada y cómo se aplican el bloqueo, la liberación y la confirmación de forma consistente.
- Precisar cómo se registra la edición que reinicia el contador de inactividad y cómo se coordinan la verificación, el registro de la confirmación y la liberación. La verificación a partir del vencimiento rechaza la confirmación.
- Definir cómo representan los contratos de consulta el instante de salida y la zona horaria del aeropuerto de origen para aplicar FR-011.

## Orden de desarrollo y verificación

- [x] Documentar la selección provisional, el bloqueo al iniciar el pago y las condiciones de liberación.
- [x] Redactar el contrato preliminar del mapa, el inicio de pago y la liberación de asientos.
- [x] Documentar el frontend, la arquitectura base y el ciclo de TDD.
- [ ] Cerrar los contratos del primer flujo y definir los comandos de ejecución local.
- [ ] Implementar el mapa, el bloqueo al iniciar el pago y la liberación por vencimiento o inactividad. Probar con dos sesiones que intentan iniciar el pago del mismo asiento (HU-02).
- [ ] Implementar la confirmación con pago ficticio. Verificar el código de reserva y comprobar que no se crean reservas duplicadas para el mismo asiento (HU-03).
- [ ] Implementar la búsqueda y comprobar los cambios de estado del vuelo con la lista abierta (HU-01).
- [ ] Implementar la vista de ocupación y comprobar los tres cambios de estado con dos sesiones abiertas (HU-04).
- [ ] Verificar la instalación y ejecución local, completar la documentación obligatoria y revisar la lista de entrega de la sección 7 del enunciado.
- [ ] Publicar la demo completa en AWS y comprobar con dos sesiones el bloqueo, la actualización SSE y la reconexión durante un reemplazo de la tarea. [Diseño y verificación del despliegue](../../aws.md#verificación-en-aws)
