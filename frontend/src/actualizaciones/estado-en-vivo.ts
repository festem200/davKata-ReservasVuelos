import { useEffect, useRef, useState } from 'react';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';

type Estado<T> = { datos: T | null; sinConexion: boolean; error: string | null; codigo?: string; campos?: string[] };
const inicial: Estado<never> = { datos: null, sinConexion: false, error: null };

export function useEstadoEnVivo<T>(eventos: string | null, tipo: string, lectura: string | null, sesion?: string) {
  const [resultado, guardar] = useState<{ lectura: string; estado: Estado<T> } | null>(null);
  const actualizar = useRef<() => void>(() => {});

  useEffect(() => {
    if (!lectura || !eventos) return;
    const ruta = lectura;
    const canal = eventos;
    const controlador = new AbortController();
    let conexion: EventSource | undefined;
    let reintento: ReturnType<typeof setTimeout> | undefined;
    let consultando = false;
    let pendiente = false;
    let sinConexion = false;
    let datos: T | null = null;
    const tipos = tipo.split(' ');

    function sesionTerminada(error: unknown) {
      if (!(error instanceof ProblemaApi) || error.datos.codigo !== 'ADMIN_REQUERIDO' || controlador.signal.aborted) return;
      clearTimeout(reintento);
      conexion?.close();
      controlador.abort();
      guardar({ lectura: ruta, estado: { datos: null, sinConexion: false, error: error.message, codigo: 'ADMIN_REQUERIDO' } });
    }

    async function leer() {
      pendiente = true;
      if (consultando || controlador.signal.aborted) return;
      consultando = true;
      try {
        while (pendiente && !controlador.signal.aborted) {
          pendiente = false;
          try {
            const vigentes = await consultar<T>(ruta, { signal: controlador.signal });
            if (controlador.signal.aborted || pendiente) continue;
            datos = vigentes;
            guardar({ lectura: ruta, estado: { datos, sinConexion, error: null } });
          } catch (error) {
            if (controlador.signal.aborted || pendiente) continue;
            const codigo = error instanceof ProblemaApi ? error.datos.codigo : undefined;
            if (codigo === 'ADMIN_REQUERIDO') { sesionTerminada(error); return; }
            const campos = error instanceof ProblemaApi ? error.datos.campos : undefined;
            guardar({ lectura: ruta, estado: { datos, sinConexion, error: mensajeDeError(error), codigo, campos } });
          }
        }
      } finally {
        consultando = false;
      }
    }

    function conectar() {
      const fuente = new EventSource(canal);
      conexion = fuente;
      fuente.onopen = () => {
        sinConexion = false;
        void leer();
      };
      fuente.onerror = () => {
        sinConexion = true;
        guardar((actual) => ({
          lectura: ruta,
          estado: { ...(actual?.lectura === ruta ? actual.estado : inicial), sinConexion },
        }));
        if (datos === null) void leer();
        if (sesion) void consultar(sesion, { signal: controlador.signal }).catch(sesionTerminada);
        if (fuente.readyState === EventSource.CLOSED) reintento = setTimeout(conectar, 1_000);
      };
      for (const evento of tipos) fuente.addEventListener(evento, leer);
    }

    conectar();
    actualizar.current = () => { void leer(); };
    return () => {
      clearTimeout(reintento);
      conexion?.close();
      controlador.abort();
      actualizar.current = () => {};
    };
  }, [eventos, tipo, lectura, sesion]);

  return { ...(resultado?.lectura === lectura ? resultado?.estado : inicial), actualizar };
}
