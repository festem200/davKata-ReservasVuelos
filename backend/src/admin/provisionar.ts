import { migrar } from '../infra/migraciones.ts';
import { abrirPostgres } from '../infra/postgres.ts';
import { provisionarAdministrador } from './sesion.ts';

const [usuario, modo, ...otros] = process.argv.slice(2);
const credencial = process.env.DEMO_ADMIN_PASSWORD;
const connectionString = process.env.DATABASE_URL;
if (!usuario || otros.length || (modo !== undefined && modo !== '--solo-crear') || !credencial || !connectionString) {
  throw new Error('Configura DATABASE_URL y DEMO_ADMIN_PASSWORD. Indica el usuario y, opcionalmente, --solo-crear.');
}

const pool = abrirPostgres({ connectionString });
try {
  await migrar(pool);
  await provisionarAdministrador(pool, usuario, credencial, modo === '--solo-crear');
  console.log('Cuenta administrativa preparada.');
} finally {
  await pool.end();
}
