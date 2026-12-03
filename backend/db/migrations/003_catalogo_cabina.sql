ALTER TABLE aeropuertos
  ADD COLUMN nombre text,
  ADD COLUMN ciudad_servida text,
  ADD COLUMN municipio text,
  ADD COLUMN pais text CHECK (pais = 'CO');

CREATE TABLE rutas_nacionales (
  origen text NOT NULL REFERENCES aeropuertos(codigo),
  destino text NOT NULL REFERENCES aeropuertos(codigo),
  fuente jsonb NOT NULL CHECK (jsonb_typeof(fuente) = 'object'
    AND fuente ?& ARRAY['url', 'entidad', 'licencia', 'fechaConsulta', 'seleccion']),
  PRIMARY KEY (origen, destino),
  CHECK (origen <> destino)
);

CREATE TABLE configuraciones_cabina (
  id text PRIMARY KEY,
  filas smallint[] NOT NULL CHECK (cardinality(filas) > 0),
  columnas text[] NOT NULL CHECK (cardinality(columnas) > 0),
  pasillos smallint[] NOT NULL
);

ALTER TABLE vuelos
  ADD COLUMN configuracion_cabina_id text REFERENCES configuraciones_cabina(id);

ALTER TABLE asientos
  ADD COLUMN fila integer GENERATED ALWAYS AS
    (substring(asiento_id FROM '^([0-9]{1,4})[A-Z]$')::integer) STORED,
  ADD COLUMN columna text GENERATED ALWAYS AS
    (substring(asiento_id FROM '^[0-9]{1,4}([A-Z])$')) STORED;
