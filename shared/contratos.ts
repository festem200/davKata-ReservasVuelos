export type EstadoAsiento = 'disponible' | 'bloqueado' | 'ocupado';
export type EstadoVuelo = 'programado' | 'retrasado' | 'cancelado' | 'agotado';
export type Asiento = { vueloId: string; asientoId: string; estado: EstadoAsiento };
export type Plazos = { venceEn: string; venceInactividadEn: string | null };
export type Bloqueo = Omit<Asiento, 'estado'> & Plazos & { bloqueoId: string; estado: 'bloqueado' };
export type Ocupacion = { disponibles: number; bloqueados: number; ocupados: number };
export type Boleto = { codigoReserva: string; vueloId: string; asientoId: string; estado: 'ocupado' };
export type Vuelo = {
  id: string;
  origen: string;
  destino: string;
  fecha: string;
  salida: string;
  llegada: string;
  zonaHorariaOrigen: string;
  tarifa: { monto: number; moneda: string };
  estado: EstadoVuelo;
  elegible?: boolean;
  duracionMinutos?: number;
};
export type Aeropuerto = { codigo: string; nombre: string; ciudadServida: string; municipio: string };
export type SeleccionViaje = {
  tipo: 'solo-ida' | 'ida-regreso';
  idaId: string;
  regresoId: string | null;
  cantidadPasajeros: number;
};
export type PasajeroDemo = {
  orden: number;
  nombre: string;
  apellidos: string;
  documentoDemo: string;
  correoDemo: string | null;
  telefonoDemo: string | null;
};
export type Borrador = SeleccionViaje & {
  id: string;
  estado: 'borrador' | 'bloqueado' | 'vencido' | 'confirmado';
  tramos: Vuelo[];
  pasajeros: PasajeroDemo[];
};
