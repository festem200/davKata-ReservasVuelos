CREATE TABLE aeropuertos (
  codigo text PRIMARY KEY CHECK (codigo ~ '^[A-Z]{3}$'),
  zona_horaria text NOT NULL
);

CREATE TABLE vuelos (
  vuelo_id text PRIMARY KEY,
  origen text NOT NULL REFERENCES aeropuertos (codigo),
  destino text NOT NULL REFERENCES aeropuertos (codigo),
  salida timestamptz NOT NULL,
  llegada timestamptz NOT NULL CHECK (llegada >= salida),
  monto_tarifa numeric NOT NULL CHECK (monto_tarifa >= 0 AND monto_tarifa < 'Infinity'::numeric),
  moneda text NOT NULL CHECK (moneda ~ '^[A-Z]{3}$'),
  estado text NOT NULL CHECK (estado IN ('programado', 'retrasado', 'cancelado', 'agotado')),
  CHECK (origen <> destino)
);

CREATE TABLE asientos (
  vuelo_id text REFERENCES vuelos (vuelo_id),
  asiento_id text,
  PRIMARY KEY (vuelo_id, asiento_id)
);
