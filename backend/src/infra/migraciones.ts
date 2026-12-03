import { readdir, readFile } from 'node:fs/promises';
import type { Pool } from 'pg';
import { enTransaccion } from './postgres.ts';

const carpeta = new URL('../../db/migrations/', import.meta.url);

export async function migrar(pool: Pool) {
  const archivos = (await readdir(carpeta)).filter((archivo) => /^\d+_.*\.sql$/.test(archivo)).sort();
  await enTransaccion(pool, async (cliente) => {
    await cliente.query("SELECT pg_advisory_xact_lock(hashtext('migraciones'), hashtext(current_schema()))");
    await cliente.query('CREATE TABLE IF NOT EXISTS migraciones (archivo text PRIMARY KEY)');
    const { rows } = await cliente.query<{ archivo: string }>('SELECT archivo FROM migraciones');
    const aplicadas = new Set(rows.map(({ archivo }) => archivo));
    for (const archivo of archivos) {
      if (aplicadas.has(archivo)) continue;
      await cliente.query(await readFile(new URL(archivo, carpeta), 'utf8'));
      await cliente.query('INSERT INTO migraciones (archivo) VALUES ($1)', [archivo]);
    }
  });
}
