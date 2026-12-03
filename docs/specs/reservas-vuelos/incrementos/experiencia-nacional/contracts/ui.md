# Contrato de vistas de la experiencia nacional

## Recorrido de compra

| Paso | Contenido y avance |
| --- | --- |
| 1. Portada | Identidad DaviAir con una cabecera roja de fondo degradado y el formulario en una tarjeta clara. Solo ida o ida y regreso, origen, destino dependiente, fecha(s), pasajeros y **Buscar vuelos**. Después del buscador, destinos colombianos ilustrados y campaña de demostración. |
| 2. Vuelo de ida | Cabecera con imagen del destino, ruta, fecha y pasajeros. Las tarjetas muestran salida, llegada, duración, número de vuelo, estado y tarifa total del tramo en COP. Seleccionar una opción elegible y continuar. |
| 3. Vuelo de regreso | Mantener la cabecera ilustrada con la ruta inversa y la fecha de regreso. Indicar en el resumen qué vuelo se eligió de ida. El calendario de demo ofrece horarios de regreso para cada par de ciudades del catálogo, incluido Cali a Bogotá. Al elegir un regreso válido se pasa a Pasajeros con ambos vuelos. En solo ida se omite el paso. |
| 4. Pasajeros | Mostrar los vuelos elegidos con número, origen, destino y horarios. **Cambiar horario** abre los resultados del tramo con los filtros precargados. Al cancelar o elegir otro horario se conservan los datos digitados y los tramos compatibles. Un grupo de campos por viajero muestra **Nombre**, **Apellidos**, **Cédula**, **Correo** y **Teléfono**. |
| 5–6. Cabina de ida y regreso | En escritorio, la leyenda queda a la izquierda, la silueta cenital del avión al centro y el resumen a la derecha. El mapa distingue el frente y la parte trasera y muestra las filas, los pasillos y las plazas del inventario del vuelo. En móvil se elige el pasajero antes de llegar al mapa y la cabina conserva la relación entre filas y columnas. El resumen identifica la ruta, el vuelo, la fecha y el asiento de cada pasajero por tramo. |
| 7. Pago simulado | Al pulsar **Iniciar pago** se solicita un bloqueo de conjunto. La pantalla presenta tarjetas de ida y regreso con ciudades, número de vuelo, horarios, pasajeros y asientos. Destaca el total en COP y agrupa los plazos aparte del formulario. En teléfono, el resumen aparece antes de la tarjeta. Ante conflicto, se indica la plaza en la cabina correspondiente. |
| 8. Confirmación | Agradecer la compra con una imagen de DaviAir. Mostrar el origen, destino y horarios por tramo, con una animación del avión que respeta movimiento reducido. Presentar referencias de seis dígitos, boletos por pasajero y un comprobante de pago simulado con valor por pasajero y total COP confirmado. |

## Interacciones y estados

- El icono de la pestaña reutiliza el símbolo de avión de DaviAir. Si el destino carece de una
  imagen propia, el encabezado de resultados muestra la fotografía de la portada.
- La pantalla de pago indica **Pago simulado** en el encabezado. El formulario usa las etiquetas
  **Tipo de tarjeta**, **Número de tarjeta**, **Nombre del titular**, **Vencimiento** y
  **Código de seguridad**. **Tipo de tarjeta** usa el selector nativo con la misma altura,
  borde y foco de los demás campos y con la flecha separada del borde y del texto. Aplica al
  pago individual y al pago agrupado en pantalla estrecha y amplia.
- **Vencimiento** ofrece teclado numérico e inserta la barra tras digitar los dos números del
  mes. Admite pegar `0928` o `09/28` y editar con retroceso. Solo se puede enviar el formulario
  con un mes de 01 a 12 y un año de dos dígitos, tanto en pago individual como agrupado.
- **Código de seguridad** oculta los dígitos al escribir, abre el teclado numérico y solo admite
  tres o cuatro dígitos. Aplica a ambos recorridos de pago simulado.
- Usar una familia de iconos de línea para las etiquetas de campos y los botones de acción. En la
  cabina, el selector de pasajero agrupa un avatar de perfil, el número y el nombre. El botón
  activo cambia de color y conserva `aria-pressed`. Los iconos son decorativos y el texto visible
  sigue siendo el nombre accesible. El contenido puede envolver en pantalla estrecha.
- Los selectores admiten búsqueda por ciudad, nombre e IATA. Mostrar etiquetas, foco, coincidencias,
  estado sin resultados y selección confirmada. Con teclado se puede navegar por las sugerencias,
  escoger una y cerrar la lista. El destino indica que primero necesita un origen cuando falta.
- La portada, las sugerencias y el paso a los resultados usan transiciones breves de opacidad.
  Con movimiento reducido activado, cada vista aparece directamente. El encabezado recibe el foco
  cuando se muestran los resultados y también al volver a editar la búsqueda.
- Mantener resumen y paso actual al avanzar. Al retroceder se conservan los datos válidos. Cambios
  de vuelo conservan solo asignaciones del itinerario que siguen aplicando y avisan sobre plazas
  invalidadas. El usuario vuelve al paso que puede corregir el problema.
- Las celdas accesibles informan código, estado y, solo en la vista de compra, su selección
  provisional. Bloqueado u ocupado no se ofrece para elegir. El mapa de cabina es un componente
  reutilizable de consulta o selección. Los pasillos no son celdas elegibles.
- Al abrir cada tramo, activar el primer pasajero sin asiento. Al asignarle una plaza,
  activar el siguiente pendiente del tramo y anunciar el cambio. La lista permite activar
  cualquier pasajero para revisar o corregir su selección.
- Cada pasajero debe tener una cédula distinta dentro del mismo viaje. Si se repite, indicar
  el campo de cada repetición, conservar lo digitado y permanecer en Pasajeros. Compartir
  correo o teléfono está permitido.
- La cabina de la demo indica **Airbus A320**, **180 asientos** y **30 filas**. El mapa permite
  recorrer todas las plazas con el desplazamiento de la página. En la compra se puede llegar
  a la última fila con el teclado. En escritorio, la lista de pasajeros de los grupos grandes
  se desplaza en su panel y no alarga el lienzo debajo del avión. El mapa se muestra sin
  selector de fila.
- La interfaz muestra mensajes de carga, vacío, error y datos atrasados sin confundirlos con
  disponibilidad cero. Se puede navegar en teléfono sin desplazamiento horizontal de la página.
- Mantener los selectores observables de la compra anterior mientras exista el flujo individual.
  Las pruebas del flujo nuevo hacen referencia al código de vuelo, la plaza y el pasajero.

## Panel administrativo

- El encabezado muestra **Iniciar sesión** con icono de perfil, fondo rojo y forma redondeada a
  una sesión anónima. Cuando hay sesión administrativa vigente, el mismo lugar muestra **Cerrar
  sesión**. La página de Ocupación usa esa acción del encabezado para cerrar la sesión.
- `/admin/ingreso` recibe credenciales de una cuenta habilitada y muestra un error genérico ante
  credenciales inválidas. `/admin/ocupacion` lista vuelos elegibles y
  `/admin/vuelos/:vueloId/ocupacion` muestra la cabina y sus totales.
- El selector filtra por número de vuelo, códigos de ruta o fecha y muestra número, ruta y salida
  en las sugerencias. La cabina se cambia solo al elegir una opción. Se conserva la clave completa
  del vuelo en el enlace y en la API. Mostrar el número y la fecha como datos separados. Combinar
  filtros de origen, destino y fecha con la búsqueda, y ofrecer una acción para restablecerlos.
- DaviAir usa un símbolo propio de avión y una paleta roja para las acciones principales.
  El ingreso administrativo presenta la ilustración a la izquierda y el formulario a la derecha
  en escritorio. En móvil, el formulario aparece primero y los campos conservan sus etiquetas visibles.
- Los enlaces públicos antiguos del panel llevan al ingreso o al equivalente administrativo
  después de autorizar. La selección y el mapa de compra siguen públicos.
- La vista distingue carga, error, pérdida de conexión y pérdida de autorización. Si vence la
  sesión o se cierra, interrumpe la lectura, cierra la conexión y solicita ingresar.
- Mostrar cabina y totales del vuelo activo. Al cambiar de vuelo, desechar mensajes y lecturas del
  anterior. La reconexión reemplaza la instantánea completa. El mapa es de consulta y solo
  presenta código y estado de plazas, sin datos de compradores.
- En escritorio, ubicar el avión a la izquierda y el selector, los datos del vuelo, los totales y
  la leyenda a la derecha. En pantallas estrechas, mostrar primero la información y luego la cabina.
  Renderizar el fuselaje completo en el flujo de la página, de la primera a la última fila, sin
  selector de fila. La flecha del selector de vuelo queda separada del borde y del texto.

[Especificación del incremento](../spec.md) · [Contrato HTTP y SSE](http-sse.md)
