export function crearCola() {
  let ultimo = Promise.resolve();
  return async function enOrden<T>(
    registrar: () => void | Promise<void>,
    ejecutar: () => Promise<T>,
  ) {
    const anterior = ultimo;
    const turno = Promise.withResolvers<void>();
    ultimo = turno.promise;
    try {
      const notificacion = Promise.resolve().then(registrar);
      const [registro] = await Promise.allSettled([notificacion, anterior]);
      if (registro.status === 'rejected') throw registro.reason;
      return await ejecutar();
    } finally {
      turno.resolve();
    }
  };
}

export function crearAdmision(avisar?: (plaza: { sesion: string; vueloId: string; asientoId: string }) => void | Promise<void>) {
  const enOrden = crearCola();
  return <T>(plaza: { sesion: string; vueloId: string; asientoId: string }, ejecutar: () => Promise<T>) =>
    enOrden(() => avisar?.(plaza), ejecutar);
}
