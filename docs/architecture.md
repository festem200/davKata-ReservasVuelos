# Arquitectura y decisiones técnicas

## Componentes previstos

El cliente presenta la búsqueda, el mapa de asientos, la confirmación y la vista de ocupación. El servidor recibe las operaciones de reserva, coordina el estado de los asientos y comunica los cambios a los clientes conectados. El [plan técnico](specs/reservas-vuelos/plan.md) recoge las reglas que deben cumplir esos componentes.

## Diagrama y justificación

Pendientes de elegir el patrón arquitectónico. El diagrama documentará el cliente, el servidor, el canal de actualizaciones y la persistencia.

## Concurrencia y estado en tiempo real

La selección del asiento es provisional. Cuando dos sesiones intentan iniciar el pago del mismo asiento disponible, el servidor acepta la primera solicitud válida según su orden de recepción. La otra sesión ve el asiento bloqueado y recibe un aviso para elegir otro. El bloqueo se libera al cumplir 10 minutos o antes por inactividad si la reserva sigue pendiente. Una confirmación exitosa con el bloqueo vigente deja el asiento ocupado de forma permanente. Los clientes deben reflejar esos cambios en el mapa y en las métricas de ocupación.

### Propuesta para el primer incremento

1. **Orden de llegada.** Una sola instancia del servidor registra las solicitudes al recibirlas y procesa en ese orden las que compiten por el mismo asiento del mismo vuelo. La coordinación es por asiento para que las solicitudes de asientos distintos puedan avanzar en paralelo.
2. **Persistencia.** Usar PostgreSQL para comprobar la disponibilidad y guardar el bloqueo en una operación atómica. El servidor procesa las solicitudes según el orden registrado y responde después de que la base de datos confirma el resultado. [Transacciones en PostgreSQL](https://www.postgresql.org/docs/current/tutorial-transactions.html)
3. **Actualización en vivo.** El cliente consulta e inicia el pago mediante HTTP. Usar Server-Sent Events (SSE) para que el servidor publique a las sesiones del vuelo los cambios ya guardados. Al reconectar, el cliente recupera el estado vigente y vuelve a recibir las actualizaciones. [Estándar de Server-Sent Events](https://html.spec.whatwg.org/multipage/server-sent-events.html)

La propuesta supone una sola instancia del servidor para el prototipo. Si el despliegue requiere varias instancias, el orden de recepción necesita coordinación compartida.

## Denegación de inventario y sustentación

Retener asientos sin concretar la compra puede agotar temporalmente el inventario disponible para otros clientes. OWASP clasifica este abuso como *Denial of Inventory* (OAT-021). [Catálogo de amenazas automatizadas de OWASP](https://owasp.org/projects/automated-threats-to-web-applications?tab=ontology)

La HU-02 del enunciado asocia el bloqueo al clic en el mapa. Para la sustentación, explicar que la solución mantiene la selección provisional y reserva el asiento al aceptar el inicio del pago, cuando el usuario expresa su intención de compra. El límite de 10 minutos y la liberación por inactividad reducen el tiempo que un asiento puede permanecer retenido por un pago abandonado. El abuso deliberado del inicio de pago sigue siendo un riesgo.

En la demo, abrir el mismo vuelo en dos sesiones. Seleccionar el asiento en una sesión, mostrar que sigue disponible en la otra, iniciar el pago y observar cómo ambas lo ven bloqueado. Dejar vencer el bloqueo y mostrar que ambas vuelven a verlo disponible.

## Decisiones técnicas pendientes

| Decisión | Aspecto que se debe justificar |
| --- | --- |
| Patrón arquitectónico y stack | Responsabilidades de cada módulo y alcance del prototipo. |
| Persistencia y concurrencia | Cómo se respeta el orden de recepción de las solicitudes y se aplican las transiciones de estado. |
| Comunicación en tiempo real | Cómo reciben y reflejan los clientes cada actualización. |
| Liberación del bloqueo | Criterio de inactividad, detección de la liberación y difusión del cambio. |
