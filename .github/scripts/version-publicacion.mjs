import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const numero = '(0|[1-9]\\d*)';
const versionBase = new RegExp('^' + [numero, numero, numero].join('\\.') + '(?:-(?:alpha|rc)\\.[1-9]\\d*)?$');
const estable = new RegExp('^v' + [numero, numero, numero].join('\\.') + '$');
const sufijos = { integration: 'alpha', laboratory: 'rc', main: '' };

export function calcularVersion(version, rama, etiquetas, etiquetasDelCommit = []) {
  const partes = version.match(versionBase)?.slice(1).map(BigInt);
  if (!partes || !Object.hasOwn(sufijos, rama)) throw new Error('Base SemVer o rama de publicación inválida.');
  const base = 'v' + partes.join('.');
  const sufijo = sufijos[rama];

  if (sufijo) {
    const prefijo = base + '-' + sufijo + '.';
    const numeroDe = (etiqueta) => etiqueta.startsWith(prefijo) ? etiqueta.slice(prefijo.length) : '';
    const mismoCommit = etiquetasDelCommit.find((etiqueta) => /^[1-9]\d*$/.test(numeroDe(etiqueta)));
    if (mismoCommit) return mismoCommit;
    const ultima = etiquetas.map(numeroDe).filter((n) => /^[1-9]\d*$/.test(n))
      .reduce((max, n) => BigInt(n) > max ? BigInt(n) : max, 0n);
    return prefijo + (ultima + 1n);
  }

  if (etiquetasDelCommit.includes(base)) return base;
  for (const etiqueta of etiquetas) {
    const anterior = etiqueta.match(estable)?.slice(1).map(BigInt);
    if (!anterior) continue;
    const diferencia = partes.findIndex((parte, indice) => parte !== anterior[indice]);
    if (diferencia === -1 || partes[diferencia] < anterior[diferencia]) {
      throw new Error('La versión estable debe ser superior a ' + etiqueta + '.');
    }
  }
  return base;
}

if (import.meta.main) {
  const etiquetas = (...args) => execFileSync('git', ['tag', ...args], { encoding: 'utf8' }).trim().split('\n');
  const { version } = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8'));
  console.log(calcularVersion(version, process.argv[2], etiquetas('--list'), etiquetas('--points-at', 'HEAD')));
}
