/**
 * Escritura de archivos iCalendar (.ics, RFC 5545) sin dependencias. Código puro: scripts/probar-calendario.ts.
 *
 * Lo usan Google Calendar, el Calendario del iPhone y Outlook. Reglas que importan:
 * - Líneas con CRLF y de 75 bytes como máximo (las largas se pliegan con un espacio al inicio).
 * - En los textos se escapan \ ; , y los saltos de línea.
 * - Las clases se repiten cada semana en la hora LOCAL del usuario (TZID), para que no se corran con el horario de verano.
 */
import type { Dia } from '@/lib/plan/huecos';

/** Todo UID que sale de Orbit termina así: al importar, lo que tenga este final se descarta (evita el bucle Google ↔ Orbit). */
export const SUFIJO_UID = '@orbit-calendario';

export type Momento =
  | { tipo: 'instante'; fecha: Date }           // en UTC ("…Z")
  | { tipo: 'local'; dia: Dia; hora: string }   // hora de pared en la zona del calendario ("HH:mm")
  | { tipo: 'dia'; dia: Dia };                  // todo el día

export type EventoIcs = {
  uid: string;                                  // sin el sufijo: se agrega solo
  resumen: string;
  inicio: Momento;
  /** Fin. Sin fin: un instante (vencimiento) o un día completo. */
  fin?: Momento;
  /** Repetir cada semana hasta este instante (incluido). */
  semanalHasta?: Date | null;
  semanal?: boolean;
  /** Días en que una clase semanal no hay (D28): EXDATE, a la misma hora local de inicio. */
  excepciones?: Dia[];
  descripcion?: string | null;
  ubicacion?: string | null;
  categoria?: string | null;
  modificado?: Date | null;
  url?: string | null;
};

export type OpcionesCalendario = {
  nombre: string;
  zona: string;
  ahora: Date;
};

const dos = (n: number) => String(n).padStart(2, '0');
const fechaDia = (d: Dia) => `${d.y}${dos(d.m)}${dos(d.d)}`;

export function utc(fecha: Date): string {
  return `${fecha.getUTCFullYear()}${dos(fecha.getUTCMonth() + 1)}${dos(fecha.getUTCDate())}T${dos(fecha.getUTCHours())}${dos(fecha.getUTCMinutes())}${dos(fecha.getUTCSeconds())}Z`;
}

function sumarUnDia(d: Dia): Dia {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + 1));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Texto de iCalendar: \ ; , y saltos de línea escapados. */
export function escapar(texto: string): string {
  return texto.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Pliega una línea a 75 bytes (UTF-8) sin cortar una letra por la mitad. */
export function plegar(linea: string): string {
  const partes: string[] = [];
  let actual = '';
  let bytes = 0;
  for (const letra of linea) {
    const b = Buffer.byteLength(letra, 'utf8');
    const limite = partes.length === 0 ? 75 : 74; // las siguientes empiezan con un espacio
    if (bytes + b > limite) {
      partes.push(actual);
      actual = '';
      bytes = 0;
    }
    actual += letra;
    bytes += b;
  }
  partes.push(actual);
  return partes.join('\r\n ');
}

/** Diferencia de la zona con UTC en ese instante, como "-0400". */
export function desfase(zona: string, en: Date): string {
  const p = new Intl.DateTimeFormat('en-US', {
    timeZone: zona, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric',
  }).formatToParts(en);
  const v = (t: string) => +p.find((x) => x.type === t)!.value;
  const visto = Date.UTC(v('year'), v('month') - 1, v('day'), v('hour'), v('minute'));
  const min = Math.round((visto - Math.floor(en.getTime() / 60_000) * 60_000) / 60_000);
  const signo = min < 0 ? '-' : '+';
  const a = Math.abs(min);
  return `${signo}${dos(Math.floor(a / 60))}${dos(a % 60)}`;
}

/**
 * VTIMEZONE mínimo con el desfase actual. Exacto para zonas sin horario de verano (Bolivia, Perú, Colombia…);
 * en las demás, Google, Apple y Outlook reconocen el nombre IANA del TZID y usan sus propias reglas.
 */
function zonaHoraria(zona: string, ahora: Date): string[] {
  const d = desfase(zona, ahora);
  return [
    'BEGIN:VTIMEZONE', `TZID:${zona}`,
    'BEGIN:STANDARD', 'DTSTART:19700101T000000', `TZOFFSETFROM:${d}`, `TZOFFSETTO:${d}`, `TZNAME:${d.slice(0, 3)}`, 'END:STANDARD',
    'END:VTIMEZONE',
  ];
}

function propiedadMomento(nombre: 'DTSTART' | 'DTEND', m: Momento, zona: string): string {
  if (m.tipo === 'instante') return `${nombre}:${utc(m.fecha)}`;
  if (m.tipo === 'dia') return `${nombre};VALUE=DATE:${fechaDia(m.dia)}`;
  return `${nombre};TZID=${zona}:${fechaDia(m.dia)}T${m.hora.replace(':', '')}00`;
}

function evento(e: EventoIcs, o: OpcionesCalendario): string[] {
  const l = ['BEGIN:VEVENT', `UID:${e.uid}${SUFIJO_UID}`, `DTSTAMP:${utc(o.ahora)}`];
  l.push(propiedadMomento('DTSTART', e.inicio, o.zona));
  if (e.fin) l.push(propiedadMomento('DTEND', e.fin, o.zona));
  else if (e.inicio.tipo === 'dia') l.push(propiedadMomento('DTEND', { tipo: 'dia', dia: sumarUnDia(e.inicio.dia) }, o.zona));
  if (e.semanal) l.push(`RRULE:FREQ=WEEKLY${e.semanalHasta ? `;UNTIL=${utc(e.semanalHasta)}` : ''}`);
  if (e.semanal && e.excepciones?.length && e.inicio.tipo === 'local') {
    const hora = e.inicio.hora.replace(':', '');
    l.push(`EXDATE;TZID=${o.zona}:${e.excepciones.map((d) => `${fechaDia(d)}T${hora}00`).join(',')}`);
  }
  l.push(`SUMMARY:${escapar(e.resumen)}`);
  if (e.descripcion) l.push(`DESCRIPTION:${escapar(e.descripcion)}`);
  if (e.ubicacion) l.push(`LOCATION:${escapar(e.ubicacion)}`);
  if (e.categoria) l.push(`CATEGORIES:${escapar(e.categoria)}`);
  if (e.url) l.push(`URL:${e.url}`);
  if (e.modificado) l.push(`LAST-MODIFIED:${utc(e.modificado)}`);
  l.push('TRANSP:OPAQUE', 'END:VEVENT');
  return l;
}

/** Calendario completo, listo para servir como text/calendar. */
export function armarCalendario(eventos: EventoIcs[], o: OpcionesCalendario): string {
  const usaZona = eventos.some((e) => e.inicio.tipo === 'local' || e.fin?.tipo === 'local');
  const lineas = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Orbit//Calendario inteligente//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapar(o.nombre)}`, `X-WR-TIMEZONE:${o.zona}`,
    // Cada cuánto conviene volver a leerlo (Apple y Outlook lo respetan; Google decide solo)
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H', 'X-PUBLISHED-TTL:PT1H',
    ...(usaZona ? zonaHoraria(o.zona, o.ahora) : []),
    ...eventos.flatMap((e) => evento(e, o)),
    'END:VCALENDAR',
  ];
  return lineas.map(plegar).join('\r\n') + '\r\n';
}
