import pg from 'pg';
import type { Pool, PoolClient, PoolConfig } from 'pg';

export function abrirPostgres(config: PoolConfig): Pool {
  const pool = new pg.Pool(config);
  pool.on('error', (error) => console.error('Error en conexión inactiva de PostgreSQL', error.name));
  return pool;
}

export async function enTransaccion<T>(pool: Pool, ejecutar: (cliente: PoolClient) => Promise<T>): Promise<T> {
  const cliente = await pool.connect();
  let errorAlRevertir: Error | undefined;
  try {
    await cliente.query('BEGIN');
    const resultado = await ejecutar(cliente);
    await cliente.query('COMMIT');
    return resultado;
  } catch (error) {
    try {
      await cliente.query('ROLLBACK');
    } catch (fallo) {
      errorAlRevertir = fallo instanceof Error ? fallo : new Error('Falló ROLLBACK');
    }
    throw error;
  } finally {
    cliente.release(errorAlRevertir);
  }
}
