import { useState } from 'react';
import type { FormEvent } from 'react';
import type { Borrador, PasajeroDemo } from '../../../shared/contratos.ts';
import { consultar, mensajeDeError, ProblemaApi } from '../api.ts';

const campos = [
  ['nombre', 'Nombre', 'text'],
  ['apellidos', 'Apellidos', 'text'],
  ['documentoDemo', 'Cédula ficticia', 'text'],
  ['correoDemo', 'Correo ficticio', 'email'],
  ['telefonoDemo', 'Teléfono ficticio', 'tel'],
] as const;

export function Pasajeros({ borrador, avanzar }: { borrador: Borrador; avanzar: (actual: Borrador) => void }) {
  const [error, fijarError] = useState<string>();
  const [invalidos, fijarInvalidos] = useState<string[]>([]);
  const [guardando, fijarGuardando] = useState(false);
  async function guardar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const datos = new FormData(evento.currentTarget);
    const pasajeros = Array.from({ length: borrador.cantidadPasajeros }, (_, indice) =>
      Object.fromEntries(campos.map(([clave]) => [clave, datos.get(`pasajeros.${indice + 1}.${clave}`)])));
    fijarGuardando(true);
    fijarError(undefined);
    fijarInvalidos([]);
    try {
      avanzar(await consultar<Borrador>('/api/itinerarios/' + borrador.id + '/pasajeros', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pasajeros }),
      }));
    } catch (problema) {
      fijarError(mensajeDeError(problema));
      if (problema instanceof ProblemaApi) fijarInvalidos(problema.datos.campos ?? []);
    } finally {
      fijarGuardando(false);
    }
  }
  return <form onSubmit={(evento) => void guardar(evento)}>
    <h1>Pasajeros</h1>
    <p>Usa únicamente datos ficticios.</p>
    {Array.from({ length: borrador.cantidadPasajeros }, (_, indice) => {
      const orden = indice + 1;
      const pasajero = borrador.pasajeros.find((p) => p.orden === orden) as PasajeroDemo | undefined;
      return <fieldset key={orden} className="pasajero"><legend>Pasajero {orden}</legend>
        <div className="formulario">{campos.map(([clave, etiqueta, tipo]) => {
          const nombre = `pasajeros.${orden}.${clave}`;
          const invalido = invalidos.includes(nombre);
          return <label key={clave}>{etiqueta}
            <input required aria-invalid={invalido} name={nombre} type={tipo} defaultValue={pasajero?.[clave] ?? ''}
              maxLength={clave === 'correoDemo' ? 254 : 100} inputMode={clave === 'documentoDemo' ? 'numeric' : undefined}
              aria-describedby={invalido ? nombre + '-error' : undefined} />
            {invalido && <small className="error-campo" id={nombre + '-error'}>Revisa este campo.</small>}
          </label>;
        })}</div>
      </fieldset>;
    })}
    {error && <p role="alert">{error}</p>}
    <button type="submit" className="principal" disabled={guardando}>Continuar a asientos</button>
  </form>;
}
