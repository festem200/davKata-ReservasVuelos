CREATE TABLE confirmaciones_viaje (
  itinerario_id uuid PRIMARY KEY REFERENCES itinerarios(id),
  codigo_confirmacion text NOT NULL UNIQUE,
  total_cop numeric NOT NULL CHECK (total_cop >= 0 AND total_cop < 'Infinity'::numeric),
  confirmada_en timestamptz NOT NULL
);

ALTER TABLE reservas
  ADD COLUMN itinerario_id uuid REFERENCES confirmaciones_viaje(itinerario_id),
  ADD COLUMN pasajero_orden integer,
  ADD FOREIGN KEY (itinerario_id, pasajero_orden) REFERENCES pasajeros(itinerario_id, orden),
  ADD CHECK ((itinerario_id IS NULL) = (pasajero_orden IS NULL));
CREATE INDEX reservas_por_viaje ON reservas(itinerario_id) WHERE itinerario_id IS NOT NULL;
