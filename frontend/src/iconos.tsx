import type { ReactNode } from 'react';

const trazos = {
  persona: 'M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2m12-14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  personas: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4m-6-8a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm5-4a4 4 0 0 1 0 8',
  documento: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm9 5h4m-4 4h4m-9-4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Zm-4 5a2.5 2.5 0 0 1 5 0',
  correo: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm-1 2 9 6 9-6',
  telefono: 'M8 3H5a2 2 0 0 0-2 2c0 9 7 16 16 16a2 2 0 0 0 2-2v-3l-5-2-2 2a12 12 0 0 1-6-6l2-2-2-5Z',
  calendario: 'M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm3-2v4m8-4v4M3 10h18',
  reloj: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Zm-10-5v5l3 2',
  ubicacion: 'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Zm-5.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  avion: 'm22 3-7 18-4-8-8-4L22 3ZM11 13l6-6',
  asiento: 'M6 4v9a3 3 0 0 0 3 3h10m-10 4h10m-9-13v5h7a2 2 0 0 1 2 2v6',
  buscar: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 5 5',
  volver: 'm11 6-6 6 6 6M5 12h15',
  avanzar: 'm13 6 6 6-6 6M4 12h15',
  cambio: 'M4 8h15l-4-4m5 12H5l4 4',
  editar: 'M12 20H4v-8l11-9 5 5-8 12Zm1-15 5 5',
  tarjeta: 'M4 5h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM2 10h20m-15 5h4',
  candado: 'M7 10V7a5 5 0 0 1 10 0v3M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm6 5v2',
  ingresar: 'M12 4h7a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-7M3 12h12m-4-4 4 4-4 4',
  salir: 'M10 4H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h5m3-8h8m-4-4 4 4-4 4',
  confirmar: 'm5 12 4 4L19 6',
  reintentar: 'M20 6v5h-5M4 18v-5h5M5 9a8 8 0 0 1 13-4l2 3M4 16l2 3a8 8 0 0 0 13-4',
  boleto: 'M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4V6Zm12 3v1m0 4v1',
};

export type NombreIcono = keyof typeof trazos;

export function Icono({ nombre }: { nombre: NombreIcono }) {
  return <svg className="icono-ui" viewBox="0 0 24 24" aria-hidden="true" focusable="false"
    fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={trazos[nombre]} />
  </svg>;
}

export function EtiquetaCampo({ id, icono, children }: { id?: string; icono: NombreIcono; children: ReactNode }) {
  return <span id={id} className="etiqueta-campo"><Icono nombre={icono} />{children}</span>;
}
