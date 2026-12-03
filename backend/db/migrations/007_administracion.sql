CREATE TABLE administradores (
  id uuid PRIMARY KEY,
  usuario text NOT NULL UNIQUE CHECK (usuario ~ '^[a-z0-9][a-z0-9_.-]{2,63}$'),
  hash_credencial text NOT NULL,
  habilitado boolean NOT NULL DEFAULT true
);
CREATE TABLE sesiones_admin (
  token_hash text PRIMARY KEY,
  administrador_id uuid NOT NULL REFERENCES administradores(id),
  vence_en timestamptz NOT NULL,
  revocada_en timestamptz
);
CREATE INDEX sesiones_admin_por_administrador ON sesiones_admin(administrador_id);
