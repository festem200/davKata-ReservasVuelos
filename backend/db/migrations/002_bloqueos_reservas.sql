CREATE TABLE bloqueos (
  bloqueo_id uuid PRIMARY KEY,
  vuelo_id text NOT NULL,
  asiento_id text NOT NULL,
  sesion_titular_id uuid NOT NULL,
  concedido_en timestamptz NOT NULL,
  vence_en timestamptz NOT NULL CHECK (vence_en = concedido_en + interval '10 minutes'),
  ultima_edicion_en timestamptz NOT NULL CHECK (ultima_edicion_en >= concedido_en AND ultima_edicion_en < vence_en),
  vence_inactividad_en timestamptz CHECK (vence_inactividad_en > ultima_edicion_en),
  estado text NOT NULL CHECK (estado IN ('activo', 'liberado', 'consumido')),
  finalizado_en timestamptz CHECK (finalizado_en >= concedido_en),
  CHECK ((estado = 'activo') = (finalizado_en IS NULL)),
  FOREIGN KEY (vuelo_id, asiento_id) REFERENCES asientos (vuelo_id, asiento_id),
  UNIQUE (bloqueo_id, vuelo_id, asiento_id)
);

CREATE UNIQUE INDEX bloqueo_activo_por_asiento
  ON bloqueos (vuelo_id, asiento_id) WHERE estado = 'activo';

CREATE TABLE reservas (
  codigo_reserva text PRIMARY KEY,
  bloqueo_id uuid NOT NULL UNIQUE,
  vuelo_id text NOT NULL,
  asiento_id text NOT NULL,
  confirmada_en timestamptz NOT NULL,
  UNIQUE (vuelo_id, asiento_id),
  FOREIGN KEY (bloqueo_id, vuelo_id, asiento_id)
    REFERENCES bloqueos (bloqueo_id, vuelo_id, asiento_id)
);
