/**
 * Lector de calendarios .ics (D27): Google Calendar, iPhone, Outlook, Moodle y Teams.
 * Convierte cada VEVENT en un EventoLeido con instantes reales (Date), sin decidir todavía qué es.
 * Código puro: scripts/probar-importar.ts.
 *
 * Zonas horarias: la hora local de un evento se interpreta con su VTIMEZONE (Outlook usa nombres de Windows como
 * "SA Western Standard Time" y siempre lo trae). Si el TZID no tiene VTIMEZONE pero es un nombre IANA, se usa ese;
 * si es una hora "flotante" (sin zona), se usa la zona del usuario.
 */
import ICAL from 'ical.js';
import { createHash } from 'node:crypto';
import { unzipSync } from 'fflate';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';
import type { Dia } from '@/lib/plan/huecos';

export const LIMITES_LECTURA = {
  /** Archivo subido (.ics o .zip). Vercel no acepta cuerpos de más de 4,5 MB. */
  bytesArchivo: 4_000_000,
  /** Texto .ics total (también lo que sale de un .zip). */
  bytesTexto: 12_000_000,
  /** Archivos .ics dentro de un .zip (Google exporta uno por calendario). */
  archivosZip: 30,
  /** Eventos leídos como máximo. */
  eventos: 8000,
  /** Vueltas al expandir una repetición (una clase semanal de años es ~300). */
  repeticiones: 1500,
};

/** Error con un mensaje para mostrar al usuario (archivo dañado, demasiado grande…). */
export class ErrorLectura extends Error {}

export type Repeticion = {
  /** Semanal cada 1 semana: candidata a clase fija. Lo demás (diaria, mensual, anual, cada 2 semanas) es "otra". */
  semanal: boolean;
  frecuencia: string;          // DAILY | WEEKLY | MONTHLY | YEARLY…
  intervalo: number;
  /** Inicios de las primeras 3 semanas de la serie: para saber qué días y a qué hora local se repite. */
  primeras: Date[];
  /** Inicio de la última vez (null = no termina). */
  ultima: Date | null;
  /** Inicios dentro de la ventana pedida (para repeticiones que no son semanales). */
  enVentana: Date[];
};

export type EventoLeido = {
  uid: string;
  calendario: string | null;
  titulo: string;
  descripcion: string | null;
  ubicacion: string | null;
  categorias: string[];
  todoElDia: boolean;
  inicio: Date;                // todo el día: 00:00 del primer día en la zona del usuario
  fin: Date;                   // todo el día: 00:00 del día siguiente al último
  diaInicio: Dia | null;       // solo todo el día
  diaFin: Dia | null;          // solo todo el día: último día (incluido)
  duracionMs: number;
  cancelado: boolean;
  /** Ocurrencia cambiada de una serie (RECURRENCE-ID): la serie ya la representa. */
  excepcion: boolean;
  repeticion: Repeticion | null;
};

export type OpcionesLectura = { zona: string; ventanaDesde: Date; ventanaHasta: Date };

const zonaValida = (z: string) => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: z });
    return true;
  } catch {
    return false;
  }
};

const hhmm = (h: number, m: number) => `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;

function sumarDias(d: Dia, n: number): Dia {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** Instante real de una hora de iCalendar. tzid: el parámetro TZID de la propiedad (para horas sin VTIMEZONE). */
export function instanteDe(t: ICAL.Time, tzid: string | null, zonaUsuario: string): Date {
  const flotante = t.zone === ICAL.Timezone.localTimezone || !t.zone;
  if (!flotante) return new Date(t.toUnixTime() * 1000); // UTC o zona con su VTIMEZONE
  const zona = tzid && zonaValida(tzid) ? tzid : zonaUsuario;
  const base = instanteEnZona({ y: t.year, m: t.month, d: t.day }, hhmm(t.hour, t.minute), zona);
  return new Date(base.getTime() + t.second * 1000);
}

const textoDe = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const s = v.replace(/\r/g, '').trim();
  return s ? s : null;
};

function uidSintetico(titulo: string, inicio: string): string {
  return 'sin-uid:' + createHash('sha1').update(`${titulo}|${inicio}`).digest('hex').slice(0, 16);
}

/** Lee UN calendario (texto .ics). Lanza ErrorLectura si no es un .ics o está dañado. */
export function leerCalendario(texto: string, o: OpcionesLectura): { calendario: string | null; eventos: EventoLeido[] } {
  const limpio = texto.replace(/^﻿/, '');
  if (!/BEGIN:VCALENDAR/i.test(limpio)) throw new ErrorLectura('El archivo no es un calendario (.ics).');
  let comp: ICAL.Component;
  try {
    comp = new ICAL.Component(ICAL.parse(limpio));
  } catch {
    throw new ErrorLectura('No pude leer el calendario: el archivo está dañado o incompleto.');
  }
  // Un .ics puede traer varios VCALENDAR concatenados; ical.js devuelve el primero (es lo normal)
  const calendario = textoDe(comp.getFirstPropertyValue('x-wr-calname'));
  const eventos: EventoLeido[] = [];

  for (const v of comp.getAllSubcomponents('vevent')) {
    if (eventos.length >= LIMITES_LECTURA.eventos) break;
    try {
      const e = new ICAL.Event(v);
      if (!e.startDate) continue;
      const titulo = textoDe(e.summary) ?? '(Sin título)';
      const tzInicio = (v.getFirstProperty('dtstart')?.getParameter('tzid') as string | undefined) ?? null;
      const todoElDia = e.startDate.isDate;
      const uid = textoDe(e.uid) ?? uidSintetico(titulo, e.startDate.toString());
      const estado = textoDe(v.getFirstPropertyValue('status'))?.toUpperCase() ?? null;
      const categorias = v.getAllProperties('categories')
        .flatMap((p) => p.getValues().map((x) => String(x).trim()))
        .filter(Boolean);

      let inicio: Date, fin: Date, diaInicio: Dia | null = null, diaFin: Dia | null = null;
      if (todoElDia) {
        diaInicio = { y: e.startDate.year, m: e.startDate.month, d: e.startDate.day };
        // DTEND de un día completo es el día SIGUIENTE (no incluido); sin DTEND = un solo día
        const finExclusivo = e.endDate && e.endDate.isDate && e.endDate.compare(e.startDate) > 0
          ? { y: e.endDate.year, m: e.endDate.month, d: e.endDate.day }
          : sumarDias(diaInicio, 1);
        diaFin = sumarDias(finExclusivo, -1);
        inicio = instanteEnZona(diaInicio, '00:00', o.zona);
        fin = instanteEnZona(finExclusivo, '00:00', o.zona);
      } else {
        inicio = instanteDe(e.startDate, tzInicio, o.zona);
        const tzFin = (v.getFirstProperty('dtend')?.getParameter('tzid') as string | undefined) ?? tzInicio;
        fin = e.endDate ? instanteDe(e.endDate, tzFin, o.zona) : inicio;
        if (fin < inicio) fin = inicio;
      }
      const duracionMs = fin.getTime() - inicio.getTime();

      let repeticion: Repeticion | null = null;
      const regla = v.getFirstPropertyValue('rrule') as ICAL.Recur | null;
      if (regla && !e.isRecurrenceException()) {
        const frecuencia = String(regla.freq ?? '').toUpperCase();
        const intervalo = regla.interval && regla.interval > 0 ? regla.interval : 1;
        const primeras: Date[] = [], enVentana: Date[] = [];
        let ultima: Date | null = null;
        const termina = Boolean(regla.until || regla.count);
        const limitePrimeras = inicio.getTime() + 21 * 86_400_000;
        const it = e.iterator();
        let vueltas = 0;
        for (let t = it.next(); t; t = it.next()) {
          if (++vueltas > LIMITES_LECTURA.repeticiones) break;
          const momento = t.isDate ? instanteEnZona({ y: t.year, m: t.month, d: t.day }, '00:00', o.zona) : instanteDe(t, tzInicio, o.zona);
          if (momento.getTime() < limitePrimeras) primeras.push(momento);
          if (momento >= o.ventanaDesde && momento <= o.ventanaHasta && enVentana.length < 60) enVentana.push(momento);
          if (termina) ultima = momento;
          // Sin fin: basta con llegar al final de la ventana
          if (!termina && momento > o.ventanaHasta && momento.getTime() >= limitePrimeras) break;
        }
        repeticion = { semanal: frecuencia === 'WEEKLY' && intervalo === 1, frecuencia, intervalo, primeras, ultima: termina ? ultima : null, enVentana };
      }

      eventos.push({
        uid, calendario, titulo,
        descripcion: textoDe(e.description), ubicacion: textoDe(e.location), categorias,
        todoElDia, inicio, fin, diaInicio, diaFin, duracionMs,
        cancelado: estado === 'CANCELLED',
        excepcion: e.isRecurrenceException(),
        repeticion,
      });
    } catch {
      // Un evento roto no tumba todo el calendario: se salta
    }
  }
  return { calendario, eventos };
}

/** De bytes subidos a textos .ics: un .ics suelto o un .zip con varios (exportación de Google). */
export function textosDeArchivo(bytes: Uint8Array): string[] {
  if (bytes.byteLength > LIMITES_LECTURA.bytesArchivo) throw new ErrorLectura('El archivo pesa más de 4 MB.');
  const esZip = bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
  const decodificar = (b: Uint8Array) => new TextDecoder('utf-8').decode(b);
  if (!esZip) return [decodificar(bytes)];

  let total = 0, archivos = 0;
  let partes: Record<string, Uint8Array>;
  try {
    partes = unzipSync(bytes, {
      // Solo .ics, y sin abrir nada que descomprimido sea enorme (zip bomb)
      filter: (f) => {
        if (!/\.ics$/i.test(f.name) || f.name.includes('__MACOSX')) return false;
        archivos++;
        total += f.originalSize;
        return archivos <= LIMITES_LECTURA.archivosZip && total <= LIMITES_LECTURA.bytesTexto;
      },
    });
  } catch {
    throw new ErrorLectura('No pude abrir el .zip.');
  }
  const textos = Object.values(partes).map(decodificar);
  if (textos.length === 0) throw new ErrorLectura('El .zip no tiene ningún calendario (.ics).');
  return textos;
}

/** Lee todos los calendarios y quita los eventos repetidos entre ellos (mismo UID y misma hora). */
export function leerTodo(textos: string[], o: OpcionesLectura): { calendarios: string[]; eventos: EventoLeido[]; fallidos: number } {
  const calendarios: string[] = [];
  const vistos = new Set<string>();
  const eventos: EventoLeido[] = [];
  let fallidos = 0;
  if (textos.reduce((s, t) => s + t.length, 0) > LIMITES_LECTURA.bytesTexto) throw new ErrorLectura('El calendario es demasiado grande.');
  for (const t of textos) {
    let r;
    try {
      r = leerCalendario(t, o);
    } catch (e) {
      if (textos.length === 1) throw e;
      fallidos++;
      continue;
    }
    if (r.calendario) calendarios.push(r.calendario);
    for (const e of r.eventos) {
      const clave = `${e.uid}|${e.inicio.getTime()}|${e.excepcion}`;
      if (vistos.has(clave)) continue;
      vistos.add(clave);
      eventos.push(e);
      if (eventos.length >= LIMITES_LECTURA.eventos) break;
    }
  }
  return { calendarios, eventos, fallidos };
}
