import { useEffect, useState } from 'react';
import type { Aeropuerto, Asignacion, Borrador } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError } from '../api.ts';
import { Pasajeros } from './pasajeros.tsx';
import { AsientosViaje } from './asientos-viaje.tsx';
import { Icono } from '../iconos.tsx';
import { PortadaNacional } from '../vuelos/portada.tsx';

export function Itinerario({ id }: { id: string }) {
  const [borrador, fijarBorrador] = useState<Borrador>();
  const [error, fijarError] = useState<string>();
  const [paso, fijarPaso] = useState<'pasajeros' | 'asientos'>('pasajeros');
  const [asignaciones, fijarAsignaciones] = useState<Asignacion[]>([]);
  const [catalogo, fijarCatalogo] = useState<Aeropuerto[]>();
  const [aviso, fijarAviso] = useState<string>();
  useEffect(() => {
    const cancelar = new AbortController();
    consultar<Borrador>('/api/itinerarios/' + id, { signal: cancelar.signal }).then(fijarBorrador)
      .catch((problema: unknown) => { if (!cancelar.signal.aborted) fijarError(mensajeDeError(problema)); });
    return () => cancelar.abort();
  }, [id]);
  if (error) return <p role="alert">{error}</p>;
  if (!borrador) return <p role="status">Cargando tu viaje…</p>;
  if (borrador.estado === 'bloqueado' || borrador.estado === 'confirmado') {
    return <a className="enlace-accion" href={'/viaje/' + id + '/pago'}><Icono nombre={borrador.estado === 'confirmado' ? 'boleto' : 'tarjeta'} />{borrador.estado === 'confirmado' ? 'Consultar boletos' : 'Retomar pago'}</a>;
  }
  if (borrador.estado === 'vencido') return <p>El viaje venció. <a href="/">Busca otro vuelo</a>.</p>;

  function actualizar(actual: Borrador) {
    const vuelos = new Set(actual.tramos.map((v) => v.id));
    const compatibles = asignaciones.filter((p) => vuelos.has(p.vueloId) && p.pasajeroOrden <= actual.cantidadPasajeros);
    if (actual.asignacionesInvalidadas?.length) {
      const plazas = actual.asignacionesInvalidadas.map((plaza) => plaza.asientoId + ' en ' + plaza.vueloId);
      fijarAviso('Revisa las plazas que dejaron de corresponder al viaje: ' + plazas.join(', ') + '.');
    }
    fijarAsignaciones(compatibles);
    fijarBorrador(actual);
    fijarCatalogo(undefined);
    fijarPaso('pasajeros');
  }
  if (catalogo) return <PortadaNacional aeropuertos={catalogo} editar={borrador} provisionales={asignaciones} alActualizar={actualizar}
    cancelar={() => fijarCatalogo(undefined)} />;
  return <section className={paso === 'asientos' ? 'panel viaje viaje-cabina' : 'panel viaje'}>
    {paso === 'pasajeros' && <p className="ayuda">{borrador.tramos.map(({ origen, destino }) => origen + ' → ' + destino).join(' · ')}</p>}
    <div className="acciones-viaje"><button className="secundario" onClick={() => {
      fijarAviso(undefined);
      void consultar<Aeropuerto[]>('/api/aeropuertos').then(fijarCatalogo, (problema: unknown) => fijarAviso(mensajeDeError(problema)));
    }}><Icono nombre="editar" />Cambiar vuelos</button></div>
    {aviso && <p role="status">{aviso}</p>}
    {paso === 'pasajeros' ? <Pasajeros borrador={borrador} avanzar={(actual) => { fijarBorrador(actual); fijarPaso('asientos'); }} />
      : <AsientosViaje borrador={borrador} asignaciones={asignaciones} fijarAsignaciones={fijarAsignaciones}
        atras={() => fijarPaso('pasajeros')} avanzar={() => window.location.assign('/viaje/' + id + '/pago')} />}
  </section>;
}
