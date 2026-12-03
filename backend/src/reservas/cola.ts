export function crearCola() {
  const turnos = new Map<string, Promise<void>>();
  return async function enOrden<T>(
    vueloId: string,
    asientoId: string,
    registrar: () => void | Promise<void>,
    ejecutar: () => Promise<T>,
  ) {
    const clave = JSON.stringify([vueloId, asientoId]);
    const anterior = turnos.get(clave);
    const turno = Promise.withResolvers<void>();
    turnos.set(clave, turno.promise);
    try {
      const notificacion = Promise.resolve().then(registrar);
      const [registro] = await Promise.allSettled([notificacion, anterior]);
      if (registro.status === 'rejected') throw registro.reason;
      return await ejecutar();
    } finally {
      turno.resolve();
      if (turnos.get(clave) === turno.promise) turnos.delete(clave);
    }
  };
}
