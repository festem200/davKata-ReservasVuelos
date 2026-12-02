# Arquitectura y decisiones técnicas

## Decisión de frontend

Elegimos **React con TypeScript y Vite** porque vamos a modelar el mapa de asientos con transiciones de estado explícitas y fáciles de probar. La pantalla debe responder al clic del usuario, a la respuesta del inicio de pago y a los eventos de disponibilidad, que pueden llegar casi al mismo tiempo.

Por ejemplo, al elegir el asiento **12A**, la pantalla marca la selección local y el mapa sigue mostrando el asiento disponible. Si el servidor avisa que otro pasajero lo bloqueó, el mapa debe mostrarlo bloqueado aunque en esa sesión se hubiera seleccionado antes. La disponibilidad la decide el servidor. El frontend refleja el resultado y permite escoger otro asiento.

En React usaremos `useReducer` para reunir los cambios del mapa en una función. Esa función toma el estado actual y una acción, y devuelve el nuevo estado. Podemos probarla directamente con un asiento inicialmente disponible, una selección local y un evento de bloqueo, y verificar qué se mostrará en cada paso sin montar el navegador. [React · `useReducer`](https://react.dev/reference/react/useReducer)

Angular también admite este diseño con `signal` y `computed`, y permite probar una función de transición por separado. Para este mapa preferimos la API de `useReducer` porque expone el modelo de acciones y transiciones directamente en el componente que controla el flujo. Ese es el criterio de la elección para esta kata. Vite aporta la plantilla de React con TypeScript para iniciar el cliente. [Angular · Signals](https://angular.dev/guide/signals) · [Vite](https://vite.dev/guide/)

## Arquitectura del prototipo

La base técnica es un **monolito modular** para el backend, con Node.js, Express y TypeScript, en una sola instancia para el prototipo. Express se encarga de HTTP y los módulos encapsulan las reglas del proyecto. PostgreSQL conserva el estado de los vuelos, asientos, bloqueos y reservas. La instancia única ofrece un punto de recepción para ordenar las solicitudes que compiten por un asiento. [Express](https://expressjs.com/en/)

| Componente | Responsabilidad |
| --- | --- |
| Frontend React | Presentar la búsqueda, el mapa, el pago y la ocupación. Mantener la selección provisional y mostrar el estado confirmado por el servidor. |
| Módulo de vuelos | Consultar vuelos y entregar el estado inicial del mapa y de la ocupación. |
| Módulo de reservas | Resolver el inicio de pago por orden de llegada, el vencimiento, la liberación por inactividad y la confirmación con pago ficticio. |
| Módulo de actualizaciones | Difundir por SSE los cambios confirmados a las sesiones del vuelo. |
| PostgreSQL | Guardar el estado vigente y aplicar las transiciones de asientos y reservas en transacciones. |

```mermaid
flowchart LR
  UI["React en el navegador"] -->|"Consultas e inicio de pago por HTTP"| API["API Express · vuelos, reservas y actualizaciones"]
  API -->|"Cambios confirmados por SSE"| UI
  API -->|"Lecturas y transacciones"| DB[("PostgreSQL")]
```

El [plan técnico](specs/reservas-vuelos/plan.md) define el orden de desarrollo y las pruebas del primer flujo.

## Concurrencia y estado en tiempo real

La selección del asiento es provisional. Cuando dos sesiones intentan iniciar el pago del mismo asiento disponible, el servidor acepta la primera solicitud válida según su orden de recepción. La otra sesión ve el asiento bloqueado y recibe un aviso para elegir otro. El bloqueo se libera al cumplir 10 minutos o antes por inactividad si la reserva sigue pendiente. Una confirmación exitosa con el bloqueo vigente deja el asiento ocupado de forma permanente. Los clientes deben reflejar esos cambios en el mapa y en las métricas de ocupación.

### Propuesta para el primer incremento

1. **Orden de llegada.** Una sola instancia del servidor registra las solicitudes al recibirlas y procesa en ese orden las que compiten por el mismo asiento del mismo vuelo. La coordinación es por asiento para que las solicitudes de asientos distintos puedan avanzar en paralelo.
2. **Persistencia.** Usar PostgreSQL para comprobar la disponibilidad y guardar el bloqueo en una operación atómica. El servidor procesa las solicitudes según el orden registrado y responde después de que la base de datos confirma el resultado. [Transacciones en PostgreSQL](https://www.postgresql.org/docs/current/tutorial-transactions.html)
3. **Actualización en vivo.** El cliente consulta e inicia el pago mediante HTTP. Usar Server-Sent Events (SSE) para que el servidor publique a las sesiones del vuelo los cambios ya guardados. Al reconectar, el cliente recupera el estado vigente y vuelve a recibir las actualizaciones. [Estándar de Server-Sent Events](https://html.spec.whatwg.org/multipage/server-sent-events.html)

Si el despliegue requiere varias instancias, el orden de recepción necesita coordinación compartida.

## Denegación de inventario y sustentación

Retener asientos sin concretar la compra puede agotar temporalmente el inventario disponible para otros clientes. OWASP clasifica este abuso como *Denial of Inventory* (OAT-021). [Catálogo de amenazas automatizadas de OWASP](https://owasp.org/projects/automated-threats-to-web-applications?tab=ontology)

La HU-02 del enunciado asocia el bloqueo al clic en el mapa. Para la sustentación, explicar que la solución mantiene la selección provisional y reserva el asiento al aceptar el inicio del pago, cuando el usuario expresa su intención de compra. El límite de 10 minutos y la liberación por inactividad reducen el tiempo que un asiento puede permanecer retenido por un pago abandonado. El abuso deliberado del inicio de pago sigue siendo un riesgo.

En la demo, abrir el mismo vuelo en dos sesiones. Seleccionar el asiento en una sesión, mostrar que sigue disponible en la otra, iniciar el pago y observar cómo ambas lo ven bloqueado. Dejar vencer el bloqueo y mostrar que ambas vuelven a verlo disponible.

## Decisiones técnicas pendientes

| Decisión | Aspecto que se debe justificar |
| --- | --- |
| Modelo de datos y titularidad | Identificadores, restricciones y forma de vincular cada bloqueo con la sesión que inició el pago. |
| Contratos HTTP y SSE | Rutas, formatos, errores y sincronización del mapa al conectar o reconectar. |
| Orden y transiciones | Cómo se registra y comprueba el orden de llegada y cómo se resuelve una confirmación que coincide con una liberación. |
| Liberación por inactividad | Qué actividad cuenta y cuánto tiempo de inactividad adelanta la liberación. |
