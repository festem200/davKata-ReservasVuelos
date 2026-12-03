# Arquitectura y decisiones técnicas

## Decisión de frontend

Elegimos **React con TypeScript y Vite** porque vamos a modelar el mapa de asientos con transiciones de estado explícitas y fáciles de probar. La pantalla debe responder al clic del usuario, a la respuesta del inicio de pago y a los eventos de disponibilidad, que pueden llegar casi al mismo tiempo.

Por ejemplo, al elegir el asiento **12A**, la pantalla marca la selección local y el mapa sigue mostrando el asiento disponible. Si el servidor avisa que otro pasajero lo bloqueó, el mapa debe mostrarlo bloqueado aunque en esa sesión se hubiera seleccionado antes. La disponibilidad la decide el servidor. El frontend refleja el resultado y permite escoger otro asiento.

En React usaremos `useReducer` para reunir los cambios del mapa en una función. Esa función toma el estado actual y una acción, y devuelve el nuevo estado. Podemos probarla directamente con un asiento inicialmente disponible, una selección local y un evento de bloqueo, y verificar qué se mostrará en cada paso sin montar el navegador. [React · `useReducer`](https://react.dev/reference/react/useReducer)

Angular también admite este diseño con `signal` y `computed`, y permite probar una función de transición por separado. Para este mapa preferimos la API de `useReducer` porque expone el modelo de acciones y transiciones directamente en el componente que controla el flujo. Ese es el criterio de la elección para esta kata. Vite aporta la plantilla de React con TypeScript para iniciar el cliente. [Angular · Signals](https://angular.dev/guide/signals) · [Vite](https://vite.dev/guide/)

## Arquitectura del prototipo

Elegimos un **monolito modular** para el backend, con Node.js, Express y TypeScript. Vuelos, reservas y actualizaciones se despliegan juntos como una aplicación, con responsabilidades separadas dentro de ella. React consume esa aplicación como cliente y PostgreSQL conserva el estado de los vuelos, asientos, bloqueos y reservas. [Arquitecturas de aplicaciones web](https://learn.microsoft.com/en-us/dotnet/standard/modern-web-apps-azure-architecture/common-web-application-architectures) · [Express](https://expressjs.com/en/)

| Componente | Responsabilidad |
| --- | --- |
| Frontend React | Presentar la búsqueda, el mapa, el pago y la ocupación. Mantener la selección provisional y mostrar el estado confirmado por el servidor. |
| Módulo de vuelos | Consultar vuelos y entregar el estado inicial del mapa y de la ocupación. |
| Módulo de reservas | Resolver el inicio de pago por orden de llegada, el vencimiento, la liberación por inactividad y la confirmación con pago ficticio. |
| Módulo de actualizaciones | Difundir por SSE los cambios confirmados a las sesiones del vuelo. |
| PostgreSQL | Guardar el estado vigente y aplicar las transiciones de asientos y reservas en transacciones. |

![Arquitectura propuesta de la aplicación. React se comunica por HTTP y SSE con el monolito modular Express, que usa PostgreSQL.](diagrams/diagrama-arquitectura.png)

[Fuente editable en draw.io](diagrams/diagrama-arquitectura.drawio) · [Ver los tres diagramas](diagrams/README.md)

### Por qué un monolito modular

El flujo crítico de la kata tiene tres pasos que deben seguir un orden. Si dos personas intentan pagar por el asiento **12A**, reservas tramita sus solicitudes en orden de llegada y concede el bloqueo a la primera válida. PostgreSQL guarda ese bloqueo en una operación atómica. Cuando la escritura se confirma, actualizaciones lo comunica por SSE a los clientes del vuelo. Ambos módulos colaboran dentro de la misma aplicación, lo que permite probar la coordinación con un despliegue de la API y una base de datos. [Plan de pruebas](specs/reservas-vuelos/plan.md#primer-incremento)

Para el prototipo ejecutaremos una sola instancia de la API, así las solicitudes que compiten por un asiento pasan por un mismo punto de recepción. El monolito define qué módulos se despliegan juntos. El orden de recepción y la operación atómica son las reglas que resuelven la competencia por el asiento. Si más adelante desplegamos varias instancias, habrá que compartir la coordinación de ese orden.

### Serverless, Clean Architecture y monorepo

| Decisión | Qué define | Aplicación a la kata |
| --- | --- | --- |
| Serverless | Cómo se ejecuta y escala la aplicación en infraestructura gestionada. | Para la demo elegimos una instancia de Express que recibe las solicitudes y mantiene las conexiones SSE. En un diseño con funciones que ejecutan solicitudes en instancias distintas, habría que compartir el orden de recepción por asiento y coordinar la entrega de los cambios a los clientes conectados. [Concurrencia de AWS Lambda](https://docs.aws.amazon.com/lambda/latest/dg/lambda-concurrency.html) |
| Clean Architecture | Cómo se orientan las dependencias del código para separar las reglas de negocio de los detalles técnicos. | Aplicaremos ese principio dentro del módulo de reservas. Las reglas de disponibilidad y vencimiento se podrán probar por separado, con Express, PostgreSQL y SSE en los bordes. Esta separación encaja dentro del monolito modular. [Clean Architecture](https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html#the-dependency-rule) |
| Monorepo | Dónde se versiona el código de varias aplicaciones o paquetes. | Ya adoptamos esa estructura con `frontend/`, `backend/` y `shared/` en el mismo repositorio Git. Así, el contrato y el cliente que lo consume pueden evolucionar en la misma pull request. Los módulos internos del backend, como vuelos y reservas, separan las responsabilidades de negocio. [Monorepos](https://nx.dev/docs/kb/what-is-a-monorepo) |

La [propuesta de despliegue en AWS](aws.md) combina el monolito modular con Fargate, la opción serverless para contenedores en la que AWS administra las máquinas que los ejecutan. [AWS Fargate](https://aws.amazon.com/fargate/)

## Por qué PostgreSQL para las reservas

Elegimos PostgreSQL para modelar la relación entre vuelos, asientos, bloqueos y reservas, proteger sus reglas de integridad y consultar la ocupación a partir de los datos guardados. La propuesta en AWS usa Amazon RDS para PostgreSQL. [Diseño en AWS](aws.md#componentes-propuestos)

- **Identificar cada asiento dentro de su vuelo.** El asiento 12A puede existir en varios vuelos. Una restricción única sobre el par vuelo y asiento permite identificar cada asiento del inventario sin duplicarlo. Las claves foráneas pueden vincular una reserva con un asiento que exista en ese vuelo. [Restricciones de PostgreSQL](https://www.postgresql.org/docs/current/ddl-constraints.html)
- **Confirmar la reserva completa en una transacción.** Si el bloqueo sigue vigente y corresponde al comprador, la operación registra la reserva y pasa el asiento a ocupado. Si la transacción falla, descarta ambos cambios. La API registra el orden de llegada para decidir quién tiene prioridad cuando dos personas solicitan el mismo asiento. [Transacciones de PostgreSQL](https://www.postgresql.org/docs/current/tutorial-transactions.html) · [Orden de llegada](#propuesta-para-el-primer-incremento)
- **Consultar la ocupación del vuelo.** El panel puede obtener sus tres totales contando los asientos del vuelo agrupados por estado. Para el primer diseño, la consulta puede calcular esos totales a partir del inventario. [Agregaciones de PostgreSQL](https://www.postgresql.org/docs/current/tutorial-agg.html) · [Panel de ocupación](specs/reservas-vuelos/dashboard-hu-04.md)

Amazon DynamoDB también es una alternativa viable. Podríamos identificar el asiento por vuelo y código, actualizarlo con la condición de que siga disponible y usar una transacción para confirmar la reserva. Su diseño parte de las consultas que se necesitan, como buscar vuelos por ruta y fecha o leer los asientos de un vuelo. La elección de PostgreSQL se basa en que las relaciones, las restricciones de integridad y los conteos por estado se pueden expresar directamente en el mismo modelo. Esta decisión es de diseño y se podrá revisar con resultados de carga y costos cuando se mida el prototipo. [Escrituras condicionales en DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Expressions.ConditionExpressions.html) · [Transacciones en DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/transaction-apis.html) · [Modelado en DynamoDB](https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/bp-modeling-nosql.html)

## Concurrencia y estado en tiempo real

La selección del asiento es provisional. Cuando dos sesiones intentan iniciar el pago del mismo asiento disponible, el servidor acepta la primera solicitud válida según su orden de recepción. La otra sesión ve el asiento bloqueado y recibe un aviso para elegir otro. El bloqueo se libera al cumplir 10 minutos o antes por inactividad si la reserva sigue pendiente. Una confirmación exitosa con el bloqueo vigente deja el asiento ocupado de forma permanente. Los clientes deben reflejar esos cambios en el mapa y en las métricas de ocupación.

### Propuesta para el primer incremento

1. **Orden de llegada.** Una sola instancia del servidor registra las solicitudes al recibirlas y procesa en ese orden las que compiten por el mismo asiento del mismo vuelo. La coordinación es por asiento para que las solicitudes de asientos distintos puedan avanzar en paralelo.
2. **Persistencia.** Usar PostgreSQL para comprobar la disponibilidad y guardar el bloqueo en una operación atómica. El servidor procesa las solicitudes según el orden registrado y responde después de que la base de datos confirma el resultado. [Transacciones en PostgreSQL](https://www.postgresql.org/docs/current/tutorial-transactions.html)
3. **Actualización en vivo.** El cliente consulta e inicia el pago mediante HTTP. Usar Server-Sent Events (SSE) para que el servidor publique a las sesiones del vuelo los cambios ya guardados. Al reconectar, el cliente recupera el estado vigente y vuelve a recibir las actualizaciones. [Estándar de Server-Sent Events](https://html.spec.whatwg.org/multipage/server-sent-events.html)

Si el despliegue requiere varias instancias, el orden de recepción necesita coordinación compartida y cada instancia necesita recibir los cambios confirmados para difundirlos a sus clientes SSE. [Evolución con varias tareas](aws.md#evolución-con-varias-tareas)

## Denegación de inventario y sustentación

Retener asientos sin concretar la compra puede agotar temporalmente el inventario disponible para otros clientes. OWASP clasifica este abuso como *Denial of Inventory* (OAT-021). [Catálogo de amenazas automatizadas de OWASP](https://owasp.org/projects/automated-threats-to-web-applications?tab=ontology)

La HU-02 del enunciado asocia el bloqueo al clic en el mapa. Para la sustentación, explicar que la solución mantiene la selección provisional y reserva el asiento al aceptar el inicio del pago, cuando el usuario expresa su intención de compra. El límite de 10 minutos y la liberación por inactividad reducen el tiempo que un asiento puede permanecer retenido por un pago abandonado. El abuso deliberado del inicio de pago sigue siendo un riesgo.

En la demo, abrir el mismo vuelo en dos sesiones. Seleccionar el asiento en una sesión, mostrar que sigue disponible en la otra, iniciar el pago y observar cómo ambas lo ven bloqueado. Dejar vencer el bloqueo y mostrar que ambas vuelven a verlo disponible.

## Decisiones técnicas del plan

| Decisión | Diseño |
| --- | --- |
| Modelo de datos y titularidad | Claves por asiento del vuelo y cookie de la sesión titular. [Modelo de datos](specs/reservas-vuelos/data-model.md) |
| Contratos HTTP y SSE | Lecturas y operaciones por HTTP. Tras reconectar SSE, la vista recupera el estado vigente. [Contrato HTTP y SSE](specs/reservas-vuelos/contracts/http-sse.md) |
| Orden y transiciones | Cola FIFO por asiento y bloqueo de fila en PostgreSQL para verificar y registrar la transición. El bloqueo debe seguir vigente al verificarse la confirmación. [Investigación técnica](specs/reservas-vuelos/research.md#2-orden-de-llegada-e-integridad) |
| Liberación por inactividad | La vista notifica la edición de un campo sin enviar su valor. El servidor mantiene los dos plazos del bloqueo. [Vencimientos](specs/reservas-vuelos/data-model.md#fechas-y-vigencia) |
