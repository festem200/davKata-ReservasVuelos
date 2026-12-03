import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { PoolClient } from 'pg';
import { fileURLToPath } from 'node:url';
import type { EstadoVuelo } from '../../shared/contratos.ts';
import type { AvisoInicioPago } from '../src/reservas/servicio.ts';
import { crearAplicacion } from '../src/app.ts';
import { provisionarAdministrador } from '../src/admin/sesion.ts';
import { cookieSesion } from '../src/http/sesion.ts';
import { abrirPostgres, enTransaccion } from '../src/infra/postgres.ts';
import { migrar } from '../src/infra/migraciones.ts';
import type { Reloj } from '../src/infra/reloj.ts';
import { crearBaseAislada } from './base-aislada.ts';
import { cargarCatalogoDemo } from '../src/vuelos/catalogo-demo.ts';
import colombia from '../../docs/specs/reservas-vuelos/incrementos/experiencia-nacional/fixtures/colombia.json' with { type: 'json' };

type Vuelo = {
  id: string;
  origen: string;
  destino: string;
  salida: string;
  llegada: string;
  tarifa: { monto: number; moneda: string };
  estado: string;
};
type Datos = {
  vuelos: Vuelo[];
  asientos: { vueloId: string; asientoId: string }[];
};
type Opciones = {
  datos: Datos;
  ahora: Reloj;
  inactividadMaximaMs: number | null;
  nacional?: boolean;
  vigenciaAdminMs?: number;
  alRegistrarInicioDePago?: (aviso: AvisoInicioPago) => void | Promise<void>;
};

export async function crearEntornoDePruebas({ datos, ahora, inactividadMaximaMs, alRegistrarInicioDePago, nacional,
  vigenciaAdminMs }: Opciones) {
  const base = await crearBaseAislada();
  const pool = abrirPostgres(base.config);
  const frontend = fileURLToPath(new URL('../../frontend/dist/', import.meta.url));
  const sesiones = { A: randomUUID(), B: randomUUID() };
  const secreto = randomUUID();
  const componer = () => crearAplicacion({
    pool, secreto, ahora, frontend, inactividadMaximaMs, vencimientosAutomaticos: false, vigenciaAdminMs,
    alRegistrarInicioDePago: ({ sesion, ...asiento }) => alRegistrarInicioDePago?.({
      ...asiento, sesion: Object.keys(sesiones).find((nombre) => sesiones[nombre as keyof typeof sesiones] === sesion) ?? sesion,
    }),
  });
  try {
    await migrar(pool);
    await provisionarAdministrador(pool, 'operador-demo', 'solo-para-pruebas-kata');
    await enTransaccion(pool, async (cliente) => {
      if (nacional) {
        await cargarCatalogoDemo(cliente);
        for (const cabina of colombia.cabinas) {
          const pasillos = cabina.gruposColumnas.slice(0, -1)
            .map((_grupo, i) => cabina.gruposColumnas.slice(0, i + 1).flat().length);
          await cliente.query('UPDATE configuraciones_cabina SET filas=$2, columnas=$3, pasillos=$4 WHERE id=$1',
            [cabina.id, cabina.filas.map(({ numero }) => numero), cabina.gruposColumnas.flat(), pasillos]);
        }
        for (const vuelo of colombia.vuelos) {
          const cabina = colombia.cabinas.find(({ id }) => id === vuelo.cabinaId);
          if (!cabina) throw new Error('La cabina del fixture no existe.');
          await cliente.query('INSERT INTO vuelos VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)',
            [vuelo.id, vuelo.origen, vuelo.destino, vuelo.salida, vuelo.llegada, vuelo.tarifaCOP, 'COP', vuelo.estado, cabina.id]);
          const mapeo = cabina.filas.flatMap(({ numero, plazas }) => plazas.map((columna) => numero + columna));
          await cliente.query('INSERT INTO asientos (vuelo_id, asiento_id) SELECT $1, unnest($2::text[])', [vuelo.id, mapeo]);
          for (const [asiento, estado] of Object.entries(vuelo.plazasNoDisponibles)) {
            const id = randomUUID();
            const instante = new Date(ahora());
            const ocupado = estado === 'ocupado';
            await cliente.query(`
              INSERT INTO bloqueos VALUES ($1,$2,$3,$4,$5,$5::timestamptz + interval '10 minutes',$5,NULL,$6,$7)
            `, [id, vuelo.id, asiento, randomUUID(), instante, ocupado ? 'consumido' : 'activo', ocupado ? instante : null]);
            if (ocupado) await cliente.query('INSERT INTO reservas VALUES ($1,$2,$3,$4,$5)',
              ['FIXTURE-' + id, id, vuelo.id, asiento, instante]);
          }
        }
        return;
      }
      const codigos = [...new Set(datos.vuelos.flatMap(({ origen, destino }) => [origen, destino]))];
      for (const codigo of codigos) {
        await cliente.query('INSERT INTO aeropuertos VALUES ($1, $2)', [codigo, 'America/Bogota']);
      }
      for (const vuelo of datos.vuelos) {
        await cliente.query('INSERT INTO vuelos VALUES ($1,$2,$3,$4,$5,$6,$7,$8)', [
          vuelo.id, vuelo.origen, vuelo.destino, vuelo.salida, vuelo.llegada, vuelo.tarifa.monto, vuelo.tarifa.moneda, vuelo.estado,
        ]);
      }
      for (const asiento of datos.asientos) {
        await cliente.query('INSERT INTO asientos VALUES ($1,$2)', [asiento.vueloId, asiento.asientoId]);
      }
    });
    let aplicacion = componer();
    await aplicacion.iniciar();
    let server = aplicacion.app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const direccion = server.address();
    if (!direccion || typeof direccion === 'string') throw new Error('El servidor de pruebas no obtuvo puerto TCP.');
    let autenticarAdmin: Promise<{ cookie: string }> | undefined;
    async function detener() {
      const cerrado = new Promise<void>((resolve) => server.close(() => resolve()));
      await aplicacion.cerrar();
      server.closeAllConnections();
      await cerrado;
    }
    return {
      url: 'http://127.0.0.1:' + direccion.port,
      cabecerasSesion(nombre: keyof typeof sesiones) {
        return { cookie: cookieSesion + '=' + aplicacion.sesion.firmar(sesiones[nombre]) };
      },
      cabecerasAdmin() {
        autenticarAdmin ??= (async () => {
          const respuesta = await fetch('http://127.0.0.1:' + direccion.port + '/api/admin/sesion', {
            method: 'POST', headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ usuario: 'operador-demo', credencial: 'solo-para-pruebas-kata' }),
          });
          const cookie = respuesta.headers.get('set-cookie')?.split(';')[0];
          if (respuesta.status !== 201 || !cookie) throw new Error('No se obtuvo la sesión administrativa de prueba.');
          return { cookie };
        })();
        return autenticarAdmin;
      },
      opcionesNavegador(nombre: keyof typeof sesiones) {
        return { storageState: {
          origins: [],
          cookies: [{
            name: cookieSesion,
            value: aplicacion.sesion.firmar(sesiones[nombre]),
            domain: '127.0.0.1',
            path: '/',
            expires: -1,
            httpOnly: true,
            secure: false,
            sameSite: 'Lax' as const,
          }],
        } };
      },
      async conClienteDePruebas<T>(ejecutar: (cliente: PoolClient) => Promise<T>) {
        const cliente = await pool.connect();
        try {
          return await ejecutar(cliente);
        } finally {
          try {
            await cliente.query('ROLLBACK');
            cliente.release();
          } catch (error) {
            cliente.release(error instanceof Error ? error : true);
          }
        }
      },
      cambiarEstadoVuelo: (vueloId: string, estado: EstadoVuelo) => aplicacion.cambiarEstadoVuelo(vueloId, estado),
      procesarVencimientos: () => aplicacion.procesarVencimientos(),
      async reiniciarAplicacion() {
        await detener();
        aplicacion = componer();
        await aplicacion.iniciar();
        server = aplicacion.app.listen(direccion.port, '127.0.0.1');
        await once(server, 'listening');
      },
      async leerBloqueosActivos(vueloId: string, asientoId: string) {
        const { rows } = await pool.query('SELECT bloqueo_id AS "bloqueoId" FROM bloqueos WHERE vuelo_id=$1 AND asiento_id=$2 AND estado=\'activo\'', [vueloId, asientoId]);
        return rows;
      },
      async leerReservasConfirmadas(vueloId: string, asientoId: string) {
        const { rows } = await pool.query('SELECT codigo_reserva AS "codigoReserva" FROM reservas WHERE vuelo_id=$1 AND asiento_id=$2', [vueloId, asientoId]);
        return rows;
      },
      async cerrar() {
        await detener();
        await pool.end();
        await base.cerrar();
      },
    };
  } catch (error) {
    await pool.end();
    await base.cerrar();
    throw error;
  }
}
