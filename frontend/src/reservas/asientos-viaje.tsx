import { useEffect, useState } from 'react';
import type { Asignacion, Borrador, DatosCabina, ResumenViaje, Vuelo } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError, ProblemaApi, rutaVuelo } from '../api.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { Icono } from '../iconos.tsx';
import { Cabina, LeyendaCabina } from './cabina.tsx';

const formatoFecha = new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeZone: 'UTC' });

function useCabina(vuelo: Vuelo | undefined) {
  const ruta = vuelo ? rutaVuelo(vuelo.id) : null;
  return useEstadoEnVivo<DatosCabina>(ruta && ruta + '/eventos', 'asiento.actualizado', ruta && ruta + '/cabina');
}

export function AsientosViaje({ borrador, atras, avanzar, asignaciones, fijarAsignaciones }: {
  borrador: Borrador;
  atras: () => void;
  avanzar: (resumen: ResumenViaje) => void;
  asignaciones: Asignacion[];
  fijarAsignaciones: (actualizar: (actual: Asignacion[]) => Asignacion[]) => void;
}) {
  const [tramo, fijarTramo] = useState(0);
  const [pasajeroOrden, fijarPasajero] = useState(() => pasajeroPendiente(borrador.idaId) ?? 1);
  const [aviso, avisar] = useState<string>();
  const [enviando, fijarEnviando] = useState(false);
  const ida = useCabina(borrador.tramos[0]);
  const regreso = useCabina(borrador.tramos[1]);
  const vuelo = borrador.tramos[tramo];
  const id = vuelo.id;
  const lectura = tramo ? regreso : ida;
  const seleccionadas = asignaciones.filter((p) => p.vueloId === id);
  const activa = seleccionadas.find((p) => p.pasajeroOrden === pasajeroOrden);
  const pasajeroActivo = borrador.pasajeros.find((p) => p.orden === pasajeroOrden);
  useEffect(() => {
    const noDisponible = asignaciones.find((plaza) => {
      const cabina = plaza.vueloId === borrador.idaId ? ida.datos : regreso.datos;
      return cabina && cabina.plazas.find((p) => p.asientoId === plaza.asientoId)?.estado !== 'disponible';
    });
    if (noDisponible && !enviando) {
      avisar('La plaza ' + noDisponible.asientoId + ' de ' + noDisponible.vueloId + ' ya no está libre. Elige otra.');
      fijarAsignaciones((actual) => actual.filter((plaza) => plaza !== noDisponible));
    }
  }, [asignaciones, ida.datos, regreso.datos, borrador.idaId, enviando, fijarAsignaciones]);

  function pasajeroPendiente(vueloId: string, despuesDe = 0) {
    const asignados = new Set(asignaciones.filter((p) => p.vueloId === vueloId).map((p) => p.pasajeroOrden));
    const pendientes = borrador.pasajeros.filter((p) => p.orden !== despuesDe && !asignados.has(p.orden));
    return (pendientes.find((p) => p.orden > despuesDe) ?? pendientes[0])?.orden;
  }

  function cambiarTramo(indice: number) {
    if (indice === tramo) return;
    fijarTramo(indice);
    fijarPasajero(pasajeroPendiente(borrador.tramos[indice].id) ?? 1);
  }

  function elegir(asientoId: string) {
    avisar(undefined);
    fijarAsignaciones((actual) => {
      const restantes = actual.filter((p) => p.pasajeroOrden !== pasajeroOrden || p.vueloId !== id);
      return activa?.asientoId === asientoId ? restantes : [...restantes, { pasajeroOrden, vueloId: id, asientoId }];
    });
    if (!activa) {
      const siguiente = pasajeroPendiente(id, pasajeroOrden);
      if (siguiente !== undefined) fijarPasajero(siguiente);
    }
  }

  async function iniciar() {
    fijarEnviando(true);
    avisar(undefined);
    try {
      const resumen = await consultar<ResumenViaje>('/api/itinerarios/' + borrador.id + '/bloqueos', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ asignaciones }),
      });
      avanzar(resumen);
    } catch (problema) {
      if (problema instanceof ProblemaApi && problema.datos.asientoId) {
        const conflicto = problema.datos;
        fijarAsignaciones((actual) => actual.filter((p) => p.vueloId !== conflicto.vueloId || p.asientoId !== conflicto.asientoId));
        avisar('La plaza ' + conflicto.asientoId + ' ya no está libre. Elige otra.');
      } else avisar(mensajeDeError(problema));
      ida.actualizar.current();
      regreso.actualizar.current();
    } finally {
      fijarEnviando(false);
    }
  }

  return <div className="vista-cabina">
    <section className="guia-cabina">
      <p className="ruta-cabina">{vuelo.origen} → {vuelo.destino}</p>
      <h1>Elige tu asiento</h1>
      <p>Selecciona una plaza disponible en el avión.</p>
      <div className="tarjeta-cabina">
        <h2>Leyenda de asientos</h2>
        <LeyendaCabina seleccionable />
      </div>
    </section>
    <section className="viajeros-cabina tarjeta-cabina" aria-label="Resumen de tu selección">
      <h2>Resumen de tu selección</h2>
      <p className="detalle-vuelo-cabina"><strong>{vuelo.origen} → {vuelo.destino}</strong><br />
        <span>Vuelo {id}</span><br />
        <time dateTime={vuelo.fecha}>{formatoFecha.format(new Date(vuelo.fecha))}</time>
      </p>
      <h3>Pasajeros</h3>
      <ul className="lista-pasajeros">{borrador.pasajeros.map((p) => <li key={p.orden}>
        <button className="secundario tarjeta-pasajero" type="button" aria-pressed={pasajeroOrden === p.orden} onClick={() => fijarPasajero(p.orden)}>
          <span className="avatar-pasajero"><Icono nombre="persona" /></span>
          <span className="identidad-pasajero"><small>Pasajero {p.orden}</small><strong>{p.nombre} {p.apellidos}</strong></span>
        </button>
        <p>{borrador.tramos.map((vuelo, i) => (i ? 'Regreso ' : 'Ida ') +
          (asignaciones.find((asiento) => asiento.vueloId === vuelo.id && asiento.pasajeroOrden === p.orden)?.asientoId ?? 'sin elegir')).join(' · ')}</p>
      </li>)}</ul>
      <div className="asiento-resumen" aria-live="polite">
        <span>Asiento de {pasajeroActivo?.nombre} {pasajeroActivo?.apellidos}</span>
        <strong>{activa?.asientoId ?? 'Por elegir'}</strong>
      </div>
    </section>
    <section className="plano-cabina">
      {borrador.tramos.length > 1 && <div className="acciones-viaje tramos-cabina">
        {borrador.tramos.map(({ id }, i) => <button key={id} type="button" className="secundario"
          aria-pressed={tramo === i} onClick={() => cambiarTramo(i)}><Icono nombre={i === 0 ? 'avion' : 'volver'} />{i === 0 ? 'Cabina de ida' : 'Cabina de regreso'}</button>)}
      </div>}
      <h2 className="texto-oculto">{tramo ? 'Cabina de regreso' : 'Cabina de ida'} · {id}</h2>
      {lectura.sinConexion && <p role="status">Reconectando con la cabina…</p>}
      {lectura.error && <p role="alert">{lectura.error}</p>}
      {lectura.datos && <Cabina datos={lectura.datos} conLeyenda={false} desplazamiento="pagina" seleccionados={seleccionadas.map((p) => p.asientoId)}
        activo={activa?.asientoId} deshabilitada={enviando || Boolean(lectura.error)}
        alSeleccionar={(p) => elegir(p.asientoId)} />}
      {aviso && <p role="alert">{aviso}</p>}
    </section>
    <div className="acciones-viaje acciones-cabina">
      <button className="principal" disabled={enviando || asignaciones.length !== borrador.tramos.length * borrador.cantidadPasajeros}
        onClick={() => void iniciar()}><Icono nombre="tarjeta" />{enviando ? 'Bloqueando…' : 'Iniciar pago'}</button>
      <button className="secundario" onClick={atras}><Icono nombre="volver" />Volver a pasajeros</button>
    </div>
  </div>;
}
