# Plan de pruebas funcionales y TDD

Esta matriz convierte los 14 criterios de la [especificación funcional](spec.md) en pruebas planificadas. Antes de implementar cada incremento, se acuerdan el contrato y los casos funcionales, se escribe la primera prueba del comportamiento y se verifica que falle por el motivo esperado. Luego se implementa lo mínimo para que pase y se refactoriza con las pruebas en verde. [Ciclo de TDD](https://martinfowler.com/bliki/TestDrivenDevelopment.html)

## Casos de prueba por historia

| Caso | Escenario y evidencia esperada | Nivel principal |
| --- | --- | --- |
| HU-01.1 | Preparar vuelos con coincidencias y diferencias de origen, destino o fecha. Buscar con los tres filtros y verificar los vuelos esperados, horarios y tarifas. | Integración de API |
| HU-01.2 | Con la lista de vuelos abierta, cambiar el estado de uno de sus resultados y comprobar que la vista lo actualiza sin recargar. | Extremo a extremo |
| HU-02.1 | Dos sesiones abren el mapa del mismo vuelo. Una selecciona el asiento 12A. El asiento sigue disponible en la otra sesión y el total de bloqueados se conserva. | Extremo a extremo |
| HU-02.2 | Una sesión inicia el pago de 12A y obtiene el bloqueo. La otra ve el cambio confirmado por el servidor sin recargar. | Extremo a extremo |
| HU-02.3 | Registrar la primera solicitud y pausar su procesamiento. Registrar la segunda y reanudar. Verificar que la primera obtiene el bloqueo y la segunda recibe el estado bloqueado y el aviso. Comprobar un único bloqueo persistido. Repetir invirtiendo las sesiones. | Integración con PostgreSQL y verificación del aviso en el mapa |
| HU-02.4 | Con un reloj controlado, llegar al límite de 10 minutos del bloqueo sin confirmar la reserva. Verificar que el asiento queda disponible y que las sesiones reciben el cambio. | Dominio, integración y actualización del mapa |
| HU-02.5 | Con el umbral de inactividad acordado y el bloqueo vigente, alcanzar el límite de inactividad sin confirmar y comprobar la liberación y el cambio en vivo. | **Pendiente de especificar** el umbral y qué actividad lo reinicia |
| HU-03.1 | Confirmar el pago ficticio con un bloqueo vigente. Verificar que el asiento queda ocupado y la respuesta devuelve el código de reserva. Comparar dos reservas distintas para comprobar que tienen códigos diferentes. | Integración con PostgreSQL |
| HU-03.2 | Confirmar desde una sesión. Verificar en el otro mapa que el asiento pasa a ocupado y deja de ser seleccionable, sin recargar. | Extremo a extremo |
| HU-03.3 | Enviar dos confirmaciones concurrentes para el mismo asiento del vuelo. Comprobar que queda como máximo una reserva confirmada. | Integración con PostgreSQL |
| HU-04.1 | Partir de totales conocidos y bloquear un asiento. Verificar que disponibles disminuye en uno y bloqueados aumenta en uno. | Integración de API |
| HU-04.2 | Liberar un bloqueo por vencimiento y repetir por inactividad cuando se defina ese criterio. Verificar que bloqueados disminuye en uno y disponibles aumenta en uno. | Integración de API |
| HU-04.3 | Confirmar una reserva con bloqueo vigente. Verificar que bloqueados disminuye en uno y ocupados aumenta en uno. | Integración de API |
| HU-04.4 | Mantener abierta la vista de ocupación. Aplicar bloqueo, liberación y confirmación en escenarios controlados y comprobar que los totales cambian en vivo. | Extremo a extremo |

## Orden del primer incremento

1. Cerrar el contrato entre frontend y backend para selección, inicio de pago, conflicto y eventos de disponibilidad. Acordar los datos de prueba del vuelo y el asiento 12A.
2. Escribir la prueba HU-02.3 y comprobar que falla por la regla de prioridad o exclusión que falta. Implementar y refactorizar esa regla antes de conectar el mapa.
3. Añadir uno por uno los casos de selección provisional, difusión y vencimiento. Usar reloj controlado y sincronización explícita entre solicitudes para que la verificación dependa del orden registrado y del tiempo simulado.
4. Verificar el flujo ensamblado con dos sesiones de navegador. Vincular la prueba y su resultado al issue correspondiente antes de marcar el criterio de aceptación.

Las pruebas del módulo validarán las reglas de dominio aisladas. Las pruebas de la API cubrirán las transacciones con PostgreSQL, y las pruebas de navegador verificarán lo que ven ambas sesiones. La validación en AWS se incorpora al [plan de infraestructura](../../iac.md) y al [checklist de salida](https://github.com/festem200/davKata-ReservasVuelos/issues/15).
