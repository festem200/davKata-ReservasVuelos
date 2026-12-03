# Decisiones de diseño de la experiencia nacional

## Catálogo colombiano

Usar una selección local y reproducible de aeropuertos y pares con tráfico nacional histórico de
Aerocivil, bajo CC BY-SA 4.0. El archivo de prueba registra la consulta, la atribución y las rutas.
Separar ubicación y ciudad servida, de modo que Medellín y Rionegro encuentren el mismo aeropuerto
MDE cuando esté habilitado. El calendario sintetiza salidas, importes y cupos, sin dependencia en
tiempo de ejecución del portal externo. Se descartó consultar horarios de aerolíneas para la demo.
La consulta del campo `a_o = 2024`, agrupada por `origen` y `destino`, confirmó registros en los
ocho trayectos habilitados. La carga conserva enero a diciembre de 2024 como período de referencia.
[Tráfico comercial](https://www.datos.gov.co/d/gb6w-ynu4) · [Aeropuerto José María Córdova](https://www.ani.gov.co/sv/w/la-exposici%C3%B3n-fotogr%C3%A1fica-avances-de-la-infraestructura-lleg%C3%B3-al-aeropuerto-de-rionegro)

## Cabina y concurrencia

### Capacidad de la demo comercial

Avianca documenta un A320 de 180 plazas para operar rutas en Colombia. LATAM indica una capacidad
aproximada de 180 pasajeros en su A320 de Medellín a Bogotá. Airbus publica una configuración
de alta densidad con 180 plazas y seis por fila. La demo adopta ese modelo con 30 filas, columnas
A a F y pasillo central. Se usa una sola clase de asientos en la demostración.
[Avianca](https://www.avianca.com/es/sobre-nosotros/noticias-corporativas/2022/julio-1) ·
[LATAM](https://www.latamairlines.com/co/es/destinos/vuelos-desde-medellin-a-bogota) ·
[Airbus, sección 2-4-1](https://www.airbus.com/sites/default/files/2023-05/Airbus-techdata-AC-A320_0523.pdf#page=64)

### Representación e inventario

Asociar una configuración 2D e inmutable a los vuelos de prueba y conservar el inventario como
fuente de disponibilidad. La biblioteca visual del comprador se reutiliza en modo consulta en el
panel. Los pasillos y huecos son espacios visuales y quedan fuera del inventario.

La admisión FIFO común es la opción inicial para las solicitudes individuales y agrupadas. Conserva
el orden incluso con solapamientos entre dos vuelos y evita coordinar varias colas por intento.
Una transacción toma filas en un orden total. Tras tomar las filas y leer el estado vigente, se
verifican titularidad, elegibilidad y reloj. Se escriben todas las asignaciones o se revierte el
intento. La cola por asiento aislada se descartó para el lote porque no arbitra por sí sola el orden
de admisión de todas las plazas que compiten.

## Sesión y datos

Los pasajeros aportan datos ficticios y continúan con la sesión compradora existente. Los valores
de tarjeta quedan en el formulario. El comprador recupera únicamente el borrador y los boletos
propios. La cuenta administrativa se aprovisiona con una credencial cuyo secreto se provisiona por
ambiente. La sesión del administrador tiene un identificador distinto, se vence y se revoca en el
servidor. Los estados de cabina se publican mediante un contrato que omite datos de pasajeros,
credenciales, identificadores de reservas y datos de pago.
[Gestión de sesiones OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

## Verificación y compatibilidad

Mantener códigos de vuelo, identificadores de plaza y reservas emitidas. Para los vuelos previos
sin cabina asignada, ordenar y dibujar únicamente las plazas existentes. El panel usa una sola
instantánea del vuelo y un solo reloj para sus estados y totales, con eventos como avisos de
invalidación. El comprador conserva su canal y mapa de disponibilidad.
