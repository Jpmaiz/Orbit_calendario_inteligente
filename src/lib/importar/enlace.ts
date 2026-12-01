/**
 * Descarga un calendario desde un enlace (D27): Moodle ("Exportar calendario"), la "Dirección secreta en formato iCal"
 * de Google, o cualquier webcal://.
 * Protección: solo http(s) hacia direcciones públicas (nada de localhost ni redes internas), 3 redirecciones como
 * máximo y cada una revisada, 10 s y 4 MB como tope. El enlace no se guarda: suele traer una llave privada.
 */
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { LIMITES_LECTURA } from './lector';

const ESPERA_MS = 10_000;
const MAX_REDIRECCIONES = 3;

export class ErrorEnlace extends Error {}

/** IPv4/IPv6 privadas, locales o reservadas. */
export function ipPrivada(ip: string): boolean {
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const x = ip.toLowerCase();
  if (x.startsWith('::ffff:')) return ipPrivada(x.slice(7));
  return x === '::' || x === '::1' || x.startsWith('fc') || x.startsWith('fd') || x.startsWith('fe8') || x.startsWith('fe9')
    || x.startsWith('fea') || x.startsWith('feb') || x.startsWith('ff');
}

/** webcal:// → https://; solo http(s), sin usuario ni contraseña en el enlace. */
export function normalizarEnlace(texto: string): URL {
  let t = texto.trim();
  if (/^webcals?:\/\//i.test(t)) t = t.replace(/^webcals?:/i, 'https:');
  let u: URL;
  try {
    u = new URL(t);
  } catch {
    throw new ErrorEnlace('Eso no parece un enlace.');
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') throw new ErrorEnlace('El enlace debe empezar con https:// o webcal://');
  if (u.username || u.password) throw new ErrorEnlace('El enlace no puede llevar usuario ni contraseña.');
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) {
    throw new ErrorEnlace('Ese enlace no es público.');
  }
  if (isIP(host) && ipPrivada(host)) throw new ErrorEnlace('Ese enlace no es público.');
  return u;
}

async function revisarHost(u: URL) {
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (isIP(host)) return;
  let ips: { address: string }[];
  try {
    ips = await lookup(host, { all: true });
  } catch {
    throw new ErrorEnlace('No encuentro ese sitio. Revisa el enlace.');
  }
  if (ips.length === 0 || ips.some((i) => ipPrivada(i.address))) throw new ErrorEnlace('Ese enlace no es público.');
}

export async function descargarCalendario(texto: string): Promise<{ texto: string; host: string }> {
  let u = normalizarEnlace(texto);
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), ESPERA_MS);
  try {
    for (let i = 0; ; i++) {
      await revisarHost(u);
      let r: Response;
      try {
        r = await fetch(u, {
          redirect: 'manual', signal: control.signal,
          headers: { Accept: 'text/calendar, text/plain;q=0.9, */*;q=0.5', 'User-Agent': 'Orbit/1.0 (calendario)' },
        });
      } catch {
        throw new ErrorEnlace(control.signal.aborted ? 'El sitio tardó demasiado en responder.' : 'No pude conectarme a ese enlace.');
      }
      if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
        if (i >= MAX_REDIRECCIONES) throw new ErrorEnlace('El enlace redirige demasiadas veces.');
        u = normalizarEnlace(new URL(r.headers.get('location')!, u).toString());
        continue;
      }
      if (r.status === 401 || r.status === 403) throw new ErrorEnlace('Ese calendario es privado: usa la dirección secreta en formato iCal.');
      if (r.status === 404) throw new ErrorEnlace('Ese enlace ya no existe.');
      if (!r.ok || !r.body) throw new ErrorEnlace('El sitio no devolvió el calendario.');
      const largo = Number(r.headers.get('content-length') ?? 0);
      if (largo > LIMITES_LECTURA.bytesArchivo) throw new ErrorEnlace('El calendario pesa más de 4 MB.');

      // Leer por partes, cortando si se pasa del tope (el content-length puede mentir)
      const lector = r.body.getReader();
      const partes: Uint8Array[] = [];
      let total = 0;
      for (;;) {
        const { done, value } = await lector.read();
        if (done) break;
        total += value.byteLength;
        if (total > LIMITES_LECTURA.bytesArchivo) {
          await lector.cancel();
          throw new ErrorEnlace('El calendario pesa más de 4 MB.');
        }
        partes.push(value);
      }
      const bytes = new Uint8Array(total);
      let o = 0;
      for (const p of partes) { bytes.set(p, o); o += p.byteLength; }
      const contenido = new TextDecoder('utf-8').decode(bytes);
      if (!/BEGIN:VCALENDAR/i.test(contenido)) {
        throw new ErrorEnlace(/<html/i.test(contenido)
          ? 'Ese enlace abre una página, no un calendario. En Google usa la «Dirección secreta en formato iCal».'
          : 'Ese enlace no es un calendario (.ics).');
      }
      return { texto: contenido, host: u.hostname };
    }
  } finally {
    clearTimeout(reloj);
  }
}
