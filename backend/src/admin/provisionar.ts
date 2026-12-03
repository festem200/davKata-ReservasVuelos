import { migrar } from '../infra/migraciones.ts';
import { abrirPostgres } from '../infra/postgres.ts';
import { provisionarAdministrador } from './sesion.ts';

const [usuario, ...otros] = process.argv.slice(2);
const credencial = process.env.DEMO_ADMIN_PASSWORD;
const connectionString = process.env.DATABASE_URL;
if (!usuario || otros.length || !credencial || !connectionString) {
  throw new Error('Configura DATABASE_URL y DEMO_ADMIN_PASSWORD. Indica el usuario como argumento.');
}

const pool = abrirPostgres({ connectionString });
try {
  await migrar(pool);
  await provisionarAdministrador(pool, usuario, credencial);
  console.log('Cuenta administrativa preparada.');
} finally {
  await pool.end();
}
