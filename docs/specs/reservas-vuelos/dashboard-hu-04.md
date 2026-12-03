# HU-04 Panel administrativo de ocupación

El administrador inicia sesión y observa, por vuelo, el mapa de la cabina y su ocupación en tiempo
real. La vista es de consulta. El diseño visual es propio de la kata y usa el mismo significado de
asiento disponible, bloqueado y ocupado que el mapa del comprador.

## Acceso y recorrido

1. La persona abre el panel y, si no tiene una sesión administrativa vigente, ve el ingreso. Un
   enlace directo al detalle solicita el mismo acceso y abre el vuelo elegible tras ingresar.
2. Con sesión activa, la pantalla lista vuelos nacionales identificados por código, ruta y salida.
   La selección funciona con teclado y puntero. La lista contempla carga, vacío y reintento.
3. Al elegir un vuelo, se muestra su cabina con filas, columnas, pasillos y plazas identificadas,
   y los totales de disponibles, bloqueados y ocupados. La leyenda distingue los estados con
   rótulo o símbolo además del color.
4. Cuando otra sesión bloquea, libera o confirma una plaza, cambian esa celda y los conteos sin
   recargar. El panel no muestra datos de pasajeros ni de pago.
5. Ante una interrupción se indica que los datos están pendientes de actualizar. Al reconectar se
   recuperan juntos la cabina, los estados y los totales. Cambiar de vuelo descarta el alcance
   anterior. Cerrar sesión termina el acceso al panel y sus actualizaciones.

## Evidencia de aceptación

- Probar ingreso válido e inválido, visita anónima, sesión de comprador, enlace directo, cierre y
  expiración. Verificar que una sesión sin autorización no obtiene datos ni eventos del panel.
- Seleccionar dos vuelos con distribuciones distintas y comparar cabina, inventario y totales.
  Preparar también la salida ya transcurrida descrita en FR-011.
- Con el vuelo abierto, bloquear, liberar y ocupar la misma plaza desde un navegador comprador.
  Repetir un cambio durante un corte y comprobar el mapa y los conteos tras la reconexión.
- Comprobar la navegación por teclado y que el panel y sus respuestas carecen de información de
  pasajeros y pago.

[Historia HU-04](spec.md#hu-04-consultar-la-ocupación-del-vuelo) ·
[Contrato de vistas](incrementos/experiencia-nacional/contracts/ui.md#panel-administrativo) ·
[Contrato de datos](incrementos/experiencia-nacional/contracts/http-sse.md#administración) ·
[Escenarios de validación](incrementos/experiencia-nacional/quickstart.md)
