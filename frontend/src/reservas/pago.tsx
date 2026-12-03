import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import type { Bloqueo, Boleto as DatosBoleto, Plazos } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';
import { Boleto } from './boleto.tsx';
import { EtiquetaCampo, Icono } from '../iconos.tsx';

const formatoPlazo = new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium', timeStyle: 'medium' });
type Fallo = { mensaje: string; codigo?: string; vueloId?: string };

export function Pago({ bloqueoId }: { bloqueoId: string }) {
  const ruta = '/api/bloqueos/' + encodeURIComponent(bloqueoId);
  const [bloqueo, guardarBloqueo] = useState<Bloqueo | null>(null);
  const [boleto, guardarBoleto] = useState<DatosBoleto | null>(null);
  const [fallo, avisar] = useState<Fallo | null>(null);
  const [enviando, enviar] = useState(false);
  const actividad = useRef(Promise.resolve());

  useEffect(() => {
    const controlador = new AbortController();
    consultar<Bloqueo>(ruta, { signal: controlador.signal }).then(guardarBloqueo, (error) => {
      if (!controlador.signal.aborted) avisar(describir(error));
    });
    return () => controlador.abort();
  }, [ruta]);

  function editar() {
    actividad.current = actividad.current.catch(() => {}).then(async () => {
      const plazos = await consultar<Plazos>(ruta + '/actividad', { method: 'POST' });
      guardarBloqueo((actual) => actual && { ...actual, ...plazos });
      avisar(null);
    });
    void actividad.current.catch((error) => avisar(describir(error)));
  }

  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    enviar(true);
    avisar(null);
    try {
      await actividad.current;
      guardarBoleto(await consultar<DatosBoleto>(ruta + '/confirmacion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pagoFicticio: true }),
      }));
    } catch (error) {
      avisar(describir(error));
    } finally {
      enviar(false);
    }
  }

  if (boleto) return <Boleto boleto={boleto} />;
  const vueloInvalido = fallo?.codigo === 'VUELO_YA_SALIO' || fallo?.codigo === 'VUELO_NO_ELEGIBLE';
  const terminado = vueloInvalido || fallo?.codigo === 'BLOQUEO_NO_VIGENTE'
    || fallo?.codigo === 'RECURSO_NO_ENCONTRADO';
  const vueloId = bloqueo?.vueloId ?? fallo?.vueloId;
  const mapa = vueloId && !vueloInvalido ? '/vuelos/' + encodeURIComponent(vueloId) : '/';
  return <section className="panel">
    <h1>Pago simulado</h1>
    {fallo && <p role="alert">{fallo.mensaje}</p>}
    {!bloqueo && !fallo && <p role="status">Verificando el bloqueo…</p>}
    {bloqueo && !terminado && <>
      <p>Vuelo <strong>{bloqueo.vueloId}</strong> · Asiento <strong>{bloqueo.asientoId}</strong></p>
      <dl className="datos">
        <div><dt>Límite del bloqueo</dt><dd><time data-testid="vence-en" dateTime={bloqueo.venceEn}>{formatoPlazo.format(new Date(bloqueo.venceEn))}</time></dd></div>
        {bloqueo.venceInactividadEn && <div><dt>Límite sin editar</dt><dd>
          <time dateTime={bloqueo.venceInactividadEn}>{formatoPlazo.format(new Date(bloqueo.venceInactividadEn))}</time>
        </dd></div>}
      </dl>
      <FormularioTarjeta enviando={enviando} editar={editar} confirmar={confirmar} />
    </>}
    {(fallo || bloqueo) && <p><a href={mapa}>{mapa === '/' ? 'Buscar otro vuelo' : 'Volver al mapa'}</a></p>}
  </section>;
}

function describir(error: unknown): Fallo {
  return {
    mensaje: mensajeDeError(error),
    codigo: error instanceof ProblemaApi ? error.datos.codigo : undefined,
    vueloId: error instanceof ProblemaApi ? error.datos.vueloId : undefined,
  };
}

function formatearVencimiento(evento: ChangeEvent<HTMLInputElement>) {
  const campo = evento.currentTarget;
  const entrada = campo.value;
  const antesDelCursor = entrada.slice(0, campo.selectionStart ?? entrada.length);
  const digitos = entrada.replace(/\D/g, '').slice(0, 4);
  const borrando = (evento.nativeEvent as InputEvent).inputType?.startsWith('delete');
  const mostrarBarra = digitos.length > 2 || (digitos.length === 2 && !borrando);
  const formato = mostrarBarra ? digitos.slice(0, 2) + '/' + digitos.slice(2) : digitos;
  if (entrada === formato) return;

  const digitosAntes = Math.min(digitos.length, antesDelCursor.replace(/\D/g, '').length);
  const barraAntes = digitosAntes > 2 || (digitosAntes === 2 && (!borrando || antesDelCursor.includes('/')));
  const cursor = digitosAntes + Number(mostrarBarra && barraAntes);
  campo.value = formato;
  campo.setSelectionRange(cursor, cursor);
}

export function FormularioTarjeta({ enviando, editar, confirmar }: {
  enviando: boolean; editar: () => void; confirmar: (evento: FormEvent<HTMLFormElement>) => void;
}) {
  return <form autoComplete="off" onChange={editar} onSubmit={confirmar}>
        <fieldset className="formulario" disabled={enviando}>
          <label>
            <EtiquetaCampo id="etiqueta-tipo-tarjeta" icono="tarjeta">Tipo de tarjeta</EtiquetaCampo>
            <span className="campo-desplegable">
              <select aria-labelledby="etiqueta-tipo-tarjeta" required defaultValue="">
                <option value="" disabled>Elige un tipo</option>
                <option value="credito">Crédito</option>
                <option value="debito">Débito</option>
              </select>
            </span>
          </label>
          <label><EtiquetaCampo icono="tarjeta">Número de tarjeta</EtiquetaCampo><input inputMode="numeric" pattern="[0-9]{13,19}" maxLength={19} required /></label>
          <label><EtiquetaCampo icono="persona">Nombre del titular</EtiquetaCampo><input maxLength={80} required /></label>
          <label><EtiquetaCampo icono="calendario">Vencimiento</EtiquetaCampo>
            <input inputMode="numeric" placeholder="MM/AA" pattern="(0[1-9]|1[0-2])/[0-9]{2}"
              onChange={formatearVencimiento} required />
          </label>
          <label><EtiquetaCampo icono="candado">Código de seguridad</EtiquetaCampo><input type="password" inputMode="numeric" pattern="[0-9]{3,4}" maxLength={4} required /></label>
          <button className="principal" type="submit"><Icono nombre="confirmar" />{enviando ? 'Confirmando…' : 'Confirmar reserva'}</button>
        </fieldset>
      </form>;
}
