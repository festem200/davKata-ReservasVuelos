CREATE TABLE itinerarios (
  id uuid PRIMARY KEY,
  sesion_titular_id uuid NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('solo-ida', 'ida-regreso')),
  ida_id text NOT NULL REFERENCES vuelos (vuelo_id),
  regreso_id text REFERENCES vuelos (vuelo_id),
  cantidad_pasajeros integer NOT NULL CHECK (cantidad_pasajeros BETWEEN 1 AND 100),
  estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','bloqueado','vencido','confirmado')),
  actualizado_en timestamptz NOT NULL,
  CHECK ((tipo = 'ida-regreso') = (regreso_id IS NOT NULL)),
  CHECK (ida_id <> regreso_id)
);

CREATE TABLE pasajeros (
  itinerario_id uuid REFERENCES itinerarios ON DELETE CASCADE,
  orden integer CHECK (orden > 0),
  nombre text NOT NULL CHECK (length(btrim(nombre)) BETWEEN 1 AND 100),
  apellidos text NOT NULL CHECK (length(btrim(apellidos)) BETWEEN 1 AND 100),
  documento_demo text NOT NULL CHECK (documento_demo ~ '^[0-9]{1,30}$'),
  correo_demo text CHECK (correo_demo ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  telefono_demo text CHECK (telefono_demo ~ '^[+]?[0-9]{5,20}$'),
  PRIMARY KEY (itinerario_id, orden)
);

CREATE INDEX itinerarios_temporales ON itinerarios(actualizado_en)
  WHERE estado IN ('borrador','vencido');
