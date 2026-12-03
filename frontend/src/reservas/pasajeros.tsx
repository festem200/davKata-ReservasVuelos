import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Borrador, PasajeroDemo } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';

const campos = [
  ['nombre', 'Nombre', 'text'],
  ['apellidos', 'Apellidos', 'text'],
  ['documentoDemo', 'Cédula', 'text'],
  ['correoDemo', 'Correo', 'email'],
  ['telefonoDemo', 'Teléfono', 'tel'],
] as const;

export function Pasajeros({ borrador, avanzar }: { borrador: Borrador; avanzar: (actual: Borrador) => void }) {
  const [error, fijarError] = useState<string>();
  const [erroresCampo, fijarErroresCampo] = useState<Record<string, string>>({});
  const [guardando, fijarGuardando] = useState(false);
  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const pasajeros = Array.from({ length: borrador.cantidadPasajeros }, (_, indice) =>
      Object.fromEntries(campos.map(([clave]) => [clave, datos.get(`pasajeros.${indice + 1}.${clave}`)])));
    fijarGuardando(true);
    fijarError(undefined);
    fijarErroresCampo({});
    try {
      avanzar(await consultar<Borrador>('/api/itinerarios/' + borrador.id + '/pasajeros', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pasajeros }),
      }));
    } catch (problema) {
      fijarError(mensajeDeError(problema));
      if (problema instanceof ProblemaApi) {
        const mensaje = problema.datos.codigo === 'DOCUMENTO_DUPLICADO'
          ? 'Esta cédula ya está registrada en esta reserva.' : 'Revisa este campo.';
        fijarErroresCampo(Object.fromEntries((problema.datos.campos ?? []).map((campo) => [campo, mensaje])));
      }
    } finally {
      fijarGuardando(false);
    }
  }
  return <form onSubmit={(evento) => void guardar(evento)}>
    <h1>Pasajeros</h1>
    {Array.from({ length: borrador.cantidadPasajeros }, (_, indice) => {
      const orden = indice + 1;
      const pasajero = borrador.pasajeros.find((p) => p.orden === orden) as PasajeroDemo | undefined;
      return <fieldset key={orden} className="pasajero"><legend>Pasajero {orden}</legend>
        <div className="formulario">{campos.map(([clave, etiqueta, tipo]) => {
          const nombre = `pasajeros.${orden}.${clave}`;
          const errorCampo = erroresCampo[nombre];
          return <div key={clave}>
            <label>{etiqueta}
              <input required aria-invalid={Boolean(errorCampo)} name={nombre} type={tipo} defaultValue={pasajero?.[clave] ?? ''}
                maxLength={clave === 'correoDemo' ? 254 : 100} inputMode={clave === 'documentoDemo' ? 'numeric' : undefined}
                aria-describedby={errorCampo ? nombre + '-error' : undefined} />
            </label>
            {errorCampo && <small className="error-campo" id={nombre + '-error'}>{errorCampo}</small>}
          </div>;
        })}</div>
      </fieldset>;
    })}
    {error && <p role="alert">{error}</p>}
    <button type="submit" className="principal" disabled={guardando}>Continuar a asientos</button>
  </form>;
}
