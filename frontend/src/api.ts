type ErrorApi = {
  codigo?: string;
  mensaje?: string;
  asientoId?: string;
  vueloId?: string;
  estado?: 'bloqueado' | 'ocupado';
  campos?: string[];
};

export class ProblemaApi extends Error {
  readonly datos: ErrorApi;

  constructor(datos: ErrorApi) {
    super(datos.mensaje ?? 'No pudimos completar la solicitud. Inténtalo de nuevo.');
    this.datos = datos;
  }
}

export async function consultar<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const respuesta = await fetch(ruta, opciones);
  const datos = await respuesta.json().catch(() => null);
  if (!respuesta.ok || datos === null) throw new ProblemaApi(datos ?? {});
  return datos as T;
}

export function mensajeDeError(error: unknown) {
  return error instanceof ProblemaApi ? error.message : 'No pudimos conectar con el servidor. Inténtalo de nuevo.';
}

export function rutaVuelo(vueloId: string) {
  return '/api/vuelos/' + encodeURIComponent(vueloId);
}
