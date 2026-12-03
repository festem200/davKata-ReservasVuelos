export type Reloj = () => number;
export const relojDelSistema: Reloj = Date.now;
