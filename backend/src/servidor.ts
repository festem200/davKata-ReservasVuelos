import { once } from 'node:events';
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { crearAplicacion } from './app.ts';
import { migrar } from './infra/migraciones.ts';
import { abrirPostgres } from './infra/postgres.ts';

const { DATABASE_URL, SESSION_SECRET, HOST = '127.0.0.1', PORT = '3000', TRUST_PROXY } = process.env;
if (!DATABASE_URL) throw new Error('Configura DATABASE_URL con PostgreSQL.');
if (!SESSION_SECRET || SESSION_SECRET.length < 32) {
  throw new Error('Configura SESSION_SECRET con al menos 32 caracteres aleatorios.');
}
const puerto = Number(PORT);
if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) throw new Error('PORT debe estar entre 1 y 65535.');

const carpeta = new URL('../../frontend/dist/', import.meta.url);
try {
  await access(new URL('index.html', carpeta));
} catch {
  throw new Error('Ejecuta npm run build para compilar la interfaz.');
}

const pool = abrirPostgres({ connectionString: DATABASE_URL });
const aplicacion = crearAplicacion({
  pool,
  secreto: SESSION_SECRET,
  frontend: fileURLToPath(carpeta),
  detrasDeProxy: TRUST_PROXY === '1',
});
try {
  await migrar(pool);
  await aplicacion.iniciar();
  const server = aplicacion.app.listen(puerto, HOST);
  await once(server, 'listening');
  console.log('Reservas de vuelos en http://%s:%s', HOST, puerto);

  let cerrando = false;
  async function apagar() {
    if (cerrando) return;
    cerrando = true;
    const drenado = new Promise<void>((resolve) => server.close(() => resolve()));
    await aplicacion.cerrar();
    await drenado;
    await pool.end();
  }
  process.once('SIGINT', apagar);
  process.once('SIGTERM', apagar);
} catch (error) {
  console.error('No se pudo iniciar la aplicación', (error as NodeJS.ErrnoException)?.code ?? 'Error');
  await aplicacion.cerrar();
  await pool.end();
  process.exitCode = 1;
}
