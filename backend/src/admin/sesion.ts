import { createHash, randomBytes, randomUUID, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import type { Request, RequestHandler } from 'express';
import type { Pool } from 'pg';
import { ErrorPublico } from '../http/errores.ts';
import type { Reloj } from '../infra/reloj.ts';

const derivar = promisify(scrypt);
const salDeComparacion = randomBytes(16);
const cookieAdmin = 'kata_admin';
const formatoUsuario = /^[a-z0-9][a-z0-9_.-]{2,63}$/;
export const vigenciaAdminPredeterminadaMs = 60 * 60 * 1000;

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('base64url');
}

function tokenDe(req: Request) {
  const prefijo = cookieAdmin + '=';
  const valor = req.headers.cookie?.split(';').map((t) => t.trim()).find((t) => t.startsWith(prefijo))?.slice(prefijo.length);
  return valor && /^[\w-]{43}$/.test(valor) ? hashToken(valor) : null;
}

export function validarOrigenAdmin(req: Request) {
  const origen = req.get('origin');
  if (origen !== undefined && origen !== req.protocol + '://' + req.get('host')) throw new ErrorPublico('ADMIN_REQUERIDO');
}

export async function provisionarAdministrador(pool: Pool, usuario: string, credencial: string, soloCrear = false) {
  if (!formatoUsuario.test(usuario) || credencial.length < 12 || credencial.length > 256) {
    throw new Error('Usa un usuario de 3 a 64 caracteres y una credencial de 12 a 256 caracteres.');
  }
  const sal = randomBytes(16);
  const hash = await derivar(credencial, sal, 64) as Buffer;
  const conflicto = soloCrear ? 'DO NOTHING' : 'DO UPDATE SET hash_credencial=excluded.hash_credencial';
  const resultado = await pool.query(`
    INSERT INTO administradores (id,usuario,hash_credencial) VALUES ($1,$2,$3)
    ON CONFLICT (usuario) ${conflicto}
  `, [randomUUID(), usuario, sal.toString('hex') + ':' + hash.toString('hex')]);
  if (!resultado.rowCount) throw new Error('La cuenta administrativa ya existe.');
}

function opcionesCookie(req: Request) {
  return { httpOnly: true, sameSite: 'lax' as const, secure: req.secure, path: '/' };
}

export function crearSesionAdmin(pool: Pool, ahora: Reloj, vigenciaMs: number) {
  const flujos = new Map<string, Set<() => void>>();

  async function leerHash(hash: string | null) {
    if (!hash) return null;
    const { rows: [sesion] } = await pool.query<{ usuario: string; venceEn: Date }>(`
      SELECT a.usuario, s.vence_en AS "venceEn" FROM sesiones_admin s
      JOIN administradores a ON a.id=s.administrador_id
      WHERE s.token_hash=$1 AND s.revocada_en IS NULL AND s.vence_en > $2 AND a.habilitado
    `, [hash, new Date(ahora())]);
    return sesion ?? null;
  }

  async function leer(req: Request) { return leerHash(tokenDe(req)); }
  const exigir: RequestHandler = async (req, res, next) => {
    const sesion = await leer(req);
    if (!sesion) throw new ErrorPublico('ADMIN_REQUERIDO');
    res.locals.admin = sesion;
    next();
  };
  const ingresar: RequestHandler = async (req, res) => {
    validarOrigenAdmin(req);
    const usuario = typeof req.body?.usuario === 'string' ? req.body.usuario.trim().toLowerCase() : '';
    const credencial = req.body?.credencial;
    if (!formatoUsuario.test(usuario) || typeof credencial !== 'string' || credencial.length > 256) {
      throw new ErrorPublico('ADMIN_REQUERIDO');
    }
    const { rows: [cuenta] } = await pool.query<{ id: string; hash_credencial: string; habilitado: boolean }>(
      'SELECT id, hash_credencial, habilitado FROM administradores WHERE usuario=$1', [usuario],
    );
    const [sal, hashEsperado] = (cuenta?.hash_credencial ?? '').split(':');
    const hash = await derivar(credencial, sal ? Buffer.from(sal, 'hex') : salDeComparacion, 64) as Buffer;
    const esperado = hashEsperado ? Buffer.from(hashEsperado, 'hex') : Buffer.alloc(64);
    if (esperado.length !== hash.length || !timingSafeEqual(hash, esperado) || !cuenta?.habilitado) {
      throw new ErrorPublico('ADMIN_REQUERIDO');
    }
    const anterior = tokenDe(req);
    if (anterior) await revocar(anterior);
    const token = randomBytes(32).toString('base64url');
    const venceEn = new Date(ahora() + vigenciaMs);
    await pool.query('INSERT INTO sesiones_admin (token_hash, administrador_id, vence_en) VALUES ($1,$2,$3)',
      [hashToken(token), cuenta.id, venceEn]);
    res.cookie(cookieAdmin, token, { ...opcionesCookie(req), maxAge: vigenciaMs });
    res.status(201).json({ usuario, venceEn });
  };
  async function revocar(hash: string) {
    await pool.query('UPDATE sesiones_admin SET revocada_en=$2 WHERE token_hash=$1 AND revocada_en IS NULL',
      [hash, new Date(ahora())]);
    for (const cerrar of flujos.get(hash) ?? []) cerrar();
  }
  const salir: RequestHandler = async (req, res) => {
    validarOrigenAdmin(req);
    const hash = tokenDe(req);
    if (hash) await revocar(hash);
    res.clearCookie(cookieAdmin, opcionesCookie(req));
    res.sendStatus(204);
  };

  return {
    leer, exigir, ingresar, salir,
    vincularFlujo(req: Request, cerrar: () => void) {
      const hash = tokenDe(req);
      if (!hash) throw new ErrorPublico('ADMIN_REQUERIDO');
      const activos = flujos.get(hash) ?? new Set<() => void>();
      activos.add(cerrar);
      flujos.set(hash, activos);
      const vigilar = setInterval(() => { void leerHash(hash).then((sesion) => { if (!sesion) cerrar(); }, cerrar); }, 2_000);
      vigilar.unref();
      return {
        vigente: async () => Boolean(await leerHash(hash)),
        limpiar() {
          clearInterval(vigilar);
          activos.delete(cerrar);
          if (!activos.size) flujos.delete(hash);
        },
      };
    },
  };
}
