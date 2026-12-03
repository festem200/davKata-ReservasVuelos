import { randomUUID } from 'node:crypto';
import pg from 'pg';

export async function crearBaseAislada() {
  const connectionString = process.env.TEST_DATABASE_URL;
  if (!connectionString) throw new Error('Configura TEST_DATABASE_URL con PostgreSQL de pruebas.');
  const schema = 'kata_' + randomUUID().replaceAll('-', '');
  const admin = new pg.Pool({ connectionString });
  try {
    await admin.query('CREATE SCHEMA ' + schema);
  } catch (error) {
    await admin.end();
    throw error;
  }
  const config = { connectionString, options: '-c search_path=' + schema };
  return {
    config,
    async cerrar() {
      try {
        await admin.query('DROP SCHEMA ' + schema + ' CASCADE');
      } finally {
        await admin.end();
      }
    },
  };
}
