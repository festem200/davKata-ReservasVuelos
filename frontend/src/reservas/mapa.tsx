import { useEffect, useReducer, useState } from 'react';
import type { Asiento, Bloqueo } from '../../../shared/contratos.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { consultar, mensajeDeError, ProblemaApi, rutaVuelo } from '../api.ts';
import { mapaInicial, reducirMapa } from './estado-mapa.ts';

export function Mapa({ vueloId }: { vueloId: string }) {
  const ruta = rutaVuelo(vueloId);
  const lectura = useEstadoEnVivo<Asiento[]>(ruta + '/eventos', 'asiento.actualizado', ruta + '/asientos');
  const [mapa, despachar] = useReducer(reducirMapa, mapaInicial);
  const [enviando, enviar] = useState(false);
  const [aviso, avisar] = useState('');
  const [bloqueo, guardarBloqueo] = useState<Bloqueo | null>(null);

  useEffect(() => {
    if (lectura.datos) despachar({ tipo: 'inventario-recibido', asientos: lectura.datos });
  }, [lectura.datos]);

  async function iniciarPago() {
    const asientoId = mapa.seleccion;
    if (!asientoId || enviando) return;
    enviar(true);
    avisar('');
    try {
      const bloqueo = await consultar<Bloqueo>(ruta + '/asientos/' + encodeURIComponent(asientoId) + '/bloqueos', { method: 'POST' });
      despachar({ tipo: 'disponibilidad-actualizada', asientoId, estado: bloqueo.estado });
      guardarBloqueo(bloqueo);
    } catch (error) {
      if (error instanceof ProblemaApi && error.datos.codigo === 'ASIENTO_NO_DISPONIBLE' && error.datos.estado) {
        despachar({ tipo: 'pago-rechazado', asientoId, estado: error.datos.estado, codigo: error.datos.codigo });
        avisar(error.datos.estado === 'ocupado' ? 'El asiento ya fue reservado. Elige otro.' : 'El asiento está bloqueado. Elige otro.');
      } else {
        avisar(mensajeDeError(error));
      }
      lectura.actualizar.current();
    } finally {
      enviar(false);
    }
  }

  return <section>
    <h1>Asientos del vuelo {vueloId}</h1>
    {lectura.sinConexion && <p role="status">Reconectando. El mapa está pendiente de actualizar.</p>}
    {lectura.error && <p role="alert">{lectura.error}</p>}
    {!lectura.datos && !lectura.error && <p role="status">Consultando disponibilidad…</p>}
    {lectura.datos?.length === 0 && <p>Este vuelo no tiene asientos para seleccionar.</p>}
    <div className="asientos" aria-label="Mapa de asientos">
      {Object.entries(mapa.disponibilidad).map(([asientoId, estado]) => <button
        key={asientoId}
        type="button"
        className="asiento"
        data-testid={'asiento-' + asientoId}
        aria-pressed={mapa.seleccion === asientoId}
        disabled={estado !== 'disponible' || Boolean(lectura.error)}
        onClick={() => { avisar(''); despachar({ tipo: 'seleccionar', asientoId }); }}
      >
        <strong>{asientoId}</strong>
        <span data-testid={'estado-' + asientoId}>{estado}</span>
      </button>)}
    </div>
    {lectura.datos && lectura.datos.length > 0 &&
      <button className="principal" type="button" onClick={iniciarPago}
        disabled={!mapa.seleccion || enviando || Boolean(lectura.error)}>
        {enviando ? 'Bloqueando asiento…' : 'Iniciar pago'}
      </button>}
    {bloqueo && mapa.disponibilidad[bloqueo.asientoId] === 'bloqueado' &&
      <p role="status">Asiento {bloqueo.asientoId} bloqueado.</p>}
    {aviso && <p role="alert">{aviso}</p>}
  </section>;

}
