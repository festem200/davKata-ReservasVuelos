CREATE SEQUENCE referencias_reserva AS integer MINVALUE 1 MAXVALUE 999999 NO CYCLE;

ALTER TABLE confirmaciones_viaje
  ADD COLUMN referencia text NOT NULL UNIQUE
    DEFAULT lpad(nextval('referencias_reserva')::text, 6, '0') CHECK (referencia ~ '^[0-9]{6}$');

ALTER TABLE reservas
  ADD COLUMN referencia text NOT NULL UNIQUE
    DEFAULT lpad(nextval('referencias_reserva')::text, 6, '0') CHECK (referencia ~ '^[0-9]{6}$');
