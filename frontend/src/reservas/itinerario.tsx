import { useEffect, useRef, useState } from 'react';
import type { Aeropuerto, Asignacion, Borrador } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError } from '../api.ts';
import { Pasajeros } from './pasajeros.tsx';
import { AsientosViaje } from './asientos-viaje.tsx';
import { Icono } from '../iconos.tsx';
import { PortadaNacional } from '../vuelos/portada.tsx';
import { TarjetaTrayecto } from './tarjeta-trayecto.tsx';

export function Itinerario({ id }: { id: string }) {
  const [borrador, fijarBorrador] = useState<Borrador>();
  const [error, fijarError] = useState<string>();
  const [paso, fijarPaso] = useState<'pasajeros' | 'asientos'>(() =>
    new URLSearchParams(window.location.search).get('paso') === 'asientos' ? 'asientos' : 'pasajeros');
  const [asignaciones, fijarAsignaciones] = useState<Asignacion[]>([]);
  const [aeropuertos, fijarAeropuertos] = useState<Aeropuerto[]>([]);
  const [editor, fijarEditor] = useState<{ catalogo: Aeropuerto[]; tramo?: 'ida' | 'regreso' }>();
  const [aviso, fijarAviso] = useState<string>();
  const tituloResumen = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    const cancelar = new AbortController();
    consultar<Borrador>('/api/itinerarios/' + id, { signal: cancelar.signal }).then(fijarBorrador)
      .catch((problema: unknown) => { if (!cancelar.signal.aborted) fijarError(mensajeDeError(problema)); });
    void consultar<Aeropuerto[]>('/api/aeropuertos?alcance=todos', { signal: cancelar.signal }).then((catalogo) => {
      if (!cancelar.signal.aborted) fijarAeropuertos(catalogo);
    }, () => {});
    return () => cancelar.abort();
  }, [id]);
  if (error) return <p role="alert">{error}</p>;
  if (!borrador) return <p role="status">Cargando tu viaje…</p>;
  if (borrador.estado === 'bloqueado' || borrador.estado === 'confirmado') {
    return <a className="enlace-accion" href={'/viaje/' + id + '/pago'}><Icono nombre={borrador.estado === 'confirmado' ? 'boleto' : 'tarjeta'} />{borrador.estado === 'confirmado' ? 'Consultar boletos' : 'Retomar pago'}</a>;
  }
  if (borrador.estado === 'vencido') return <p>El bloqueo de asientos venció. <a href={'/viaje/' + id + '/pago'}>Recuperar mi viaje</a>.</p>;
  const mostrarCabina = paso === 'asientos' && borrador.pasajeros.length === borrador.cantidadPasajeros;
  const ciudades = new Map(aeropuertos.map((aeropuerto) => [aeropuerto.codigo, aeropuerto.ciudadServida]));

  function abrirEditor(tramo?: 'ida' | 'regreso') {
    fijarAviso(undefined);
    void consultar<Aeropuerto[]>('/api/aeropuertos').then((catalogo) => fijarEditor({ catalogo, tramo }),
      (problema: unknown) => fijarAviso(mensajeDeError(problema)));
  }

  function cerrarEditor() {
    fijarEditor(undefined);
    requestAnimationFrame(() => tituloResumen.current?.focus());
  }

  function actualizar(actual: Borrador) {
    const vuelos = new Set(actual.tramos.map((v) => v.id));
    const compatibles = asignaciones.filter((p) => vuelos.has(p.vueloId) && p.pasajeroOrden <= actual.cantidadPasajeros);
    if (actual.asignacionesInvalidadas?.length) {
      const plazas = actual.asignacionesInvalidadas.map((plaza) => plaza.asientoId + ' en ' + plaza.vueloId);
      fijarAviso('Revisa las plazas que dejaron de corresponder al viaje: ' + plazas.join(', ') + '.');
    }
    fijarAsignaciones(compatibles);
    fijarBorrador(actual);
    fijarPaso('pasajeros');
    cerrarEditor();
  }
  return <>
    {editor && <PortadaNacional aeropuertos={editor.catalogo} editar={borrador} provisionales={asignaciones}
      alActualizar={actualizar} cancelar={cerrarEditor} tramoInicial={editor.tramo} />}
    <section hidden={Boolean(editor)} className={mostrarCabina ? 'panel viaje viaje-cabina' : 'panel viaje'}>
      {aviso && <p role="status">{aviso}</p>}
      {!mostrarCabina ? <>
        <h1>Pasajeros</h1>
        <section className="viaje-elegido" aria-labelledby="titulo-vuelos-elegidos">
          <h2 id="titulo-vuelos-elegidos" ref={tituloResumen} tabIndex={-1}><Icono nombre="avion" />Vuelos elegidos</h2>
          <div className="viaje-elegido-tramos">
            {borrador.tramos.map((vuelo, indice) => <TarjetaTrayecto key={vuelo.id} vuelo={vuelo} ciudades={ciudades}
              tramo={indice === 0 ? 'Ida' : 'Regreso'}>
              <button type="button" className="secundario" onClick={() => abrirEditor(indice === 0 ? 'ida' : 'regreso')}>
                <Icono nombre="volver" />Cambiar horario de {indice === 0 ? 'ida' : 'regreso'}
              </button>
            </TarjetaTrayecto>)}
          </div>
        </section>
        <Pasajeros borrador={borrador} avanzar={(actual) => { fijarBorrador(actual); fijarPaso('asientos'); }} />
      </> : <>
        <div className="acciones-viaje"><button className="secundario" onClick={() => abrirEditor()}>
          <Icono nombre="editar" />Cambiar vuelos
        </button></div>
        <AsientosViaje borrador={borrador} asignaciones={asignaciones} fijarAsignaciones={fijarAsignaciones}
          atras={() => fijarPaso('pasajeros')} avanzar={() => window.location.assign('/viaje/' + id + '/pago')} />
      </>}
    </section>
  </>;
}
