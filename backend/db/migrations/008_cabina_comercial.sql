ALTER TABLE configuraciones_cabina ADD COLUMN modelo text;

INSERT INTO configuraciones_cabina (id, modelo, filas, columnas, pasillos)
VALUES (
  'A320-180',
  'Airbus A320',
  ARRAY(SELECT generate_series(1, 30)::smallint),
  ARRAY['A','B','C','D','E','F'],
  ARRAY[3]
);
