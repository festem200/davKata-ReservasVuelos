CREATE TABLE conjuntos_bloqueo (
  id uuid PRIMARY KEY,
  itinerario_id uuid NOT NULL REFERENCES itinerarios(id),
  sesion_titular_id uuid NOT NULL,
  concedido_en timestamptz NOT NULL,
  vence_en timestamptz NOT NULL CHECK (vence_en = concedido_en + interval '10 minutes'),
  ultima_edicion_en timestamptz NOT NULL CHECK (ultima_edicion_en >= concedido_en AND ultima_edicion_en < vence_en),
  vence_inactividad_en timestamptz CHECK (vence_inactividad_en > ultima_edicion_en),
  estado text NOT NULL CHECK (estado IN ('activo','liberado','consumido')),
  UNIQUE (id, itinerario_id)
);
CREATE UNIQUE INDEX conjunto_activo_por_itinerario ON conjuntos_bloqueo(itinerario_id) WHERE estado='activo';
ALTER TABLE bloqueos ADD COLUMN conjunto_id uuid REFERENCES conjuntos_bloqueo(id);
ALTER TABLE bloqueos ADD UNIQUE (bloqueo_id, vuelo_id, asiento_id, conjunto_id);

CREATE TABLE asignaciones (
  conjunto_id uuid NOT NULL,
  itinerario_id uuid NOT NULL,
  pasajero_orden integer NOT NULL,
  vuelo_id text NOT NULL,
  asiento_id text NOT NULL,
  bloqueo_id uuid NOT NULL UNIQUE,
  PRIMARY KEY (conjunto_id, pasajero_orden, vuelo_id),
  UNIQUE (conjunto_id, vuelo_id, asiento_id),
  FOREIGN KEY (itinerario_id, pasajero_orden) REFERENCES pasajeros ON DELETE CASCADE,
  FOREIGN KEY (conjunto_id, itinerario_id) REFERENCES conjuntos_bloqueo (id, itinerario_id),
  FOREIGN KEY (bloqueo_id, vuelo_id, asiento_id, conjunto_id)
    REFERENCES bloqueos (bloqueo_id, vuelo_id, asiento_id, conjunto_id)
);
CREATE INDEX bloqueos_por_conjunto ON bloqueos(conjunto_id) WHERE conjunto_id IS NOT NULL;
