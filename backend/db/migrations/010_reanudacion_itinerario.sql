ALTER TABLE itinerarios ADD COLUMN reanudado_en_id uuid REFERENCES itinerarios(id) ON DELETE SET NULL;
