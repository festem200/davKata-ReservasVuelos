import { useEffect, useReducer, useState } from 'react';
import type { Bloqueo, DatosCabina } from '../../../shared/contratos.ts';
import { useEstadoEnVivo } from '../actualizaciones/estado-en-vivo.ts';
import { consultar, mensajeDeError, ProblemaApi, rutaVuelo } from '../api.ts';
import { mapaInicial, reducirMapa } from './estado-mapa.ts';
import { Cabina } from './cabina.tsx';
import { Icono } from '../iconos.tsx';

export function Mapa({ vueloId }: { vueloId: string }) {
  const ruta = rutaVuelo(vueloId);
  const lectura = useEstadoEnVivo<DatosCabina>(ruta + '/eventos', 'asiento.actualizado', ruta + '/cabina');
  const [mapa, despachar] = useReducer(reducirMapa, mapaInicial);
  const [enviando, enviar] = useState(false);
  const [aviso, avisar] = useState('');

  useEffect(() => {
    if (lectura.datos) despachar({ tipo: 'inventario-recibido', asientos: lectura.datos.plazas });
  }, [lectura.datos]);

  async function iniciarPago() {
    const asientoId = mapa.seleccion;
    if (!asientoId || enviando) return;
    enviar(true);
    avisar('');
    try {
      const bloqueo = await consultar<Bloqueo>(ruta + '/asientos/' + encodeURIComponent(asientoId) + '/bloqueos', { method: 'POST' });
      window.location.assign('/pago/' + encodeURIComponent(bloqueo.bloqueoId));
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
    {lectura.codigo === 'VUELO_YA_SALIO' && <a className="enlace-accion" href="/"><Icono nombre="buscar" />Elegir otro vuelo</a>}
    {!lectura.datos && !lectura.error && <p role="status">Consultando disponibilidad…</p>}
    {lectura.datos && <Cabina datos={{
      ...lectura.datos,
      plazas: lectura.datos.plazas.map((p) => ({ ...p, estado: mapa.disponibilidad[p.asientoId] ?? p.estado })),
    }} activo={mapa.seleccion ?? undefined} seleccionados={mapa.seleccion ? [mapa.seleccion] : []}
      deshabilitada={Boolean(lectura.error)}
      alSeleccionar={({ asientoId }) => { avisar(''); despachar({ tipo: 'seleccionar', asientoId }); }} />}
    {lectura.datos && lectura.datos.plazas.length > 0 &&
      <button className="principal" type="button" onClick={iniciarPago}
        disabled={!mapa.seleccion || enviando || Boolean(lectura.error)}>
        <Icono nombre="tarjeta" />{enviando ? 'Bloqueando asiento…' : 'Iniciar pago'}
      </button>}
    {(aviso || mapa.aviso) && <p role="alert">{aviso || mapa.aviso}</p>}
  </section>;

}
