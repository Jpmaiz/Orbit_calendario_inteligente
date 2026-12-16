/**
 * Orbit → Google Calendar, iPhone y Outlook (D26). Convierte clases, actividades y bloques de estudio en eventos .ics.
 * Código puro (sin base de datos): scripts/probar-calendario.ts. La carga está en ./cargar.ts.
 *
 * - Clases: un evento semanal por clase, en la hora local, desde el inicio del semestre hasta su fin.
 * - Examen y exposición: a su hora, con su duración (1 h si no se sabe).
 * - Entrega, tarea y proyecto: "Vence: …" en el momento exacto en que vencen.
 * - Sin hora definida: todo el día (la hora guardada es solo interna).
 * - Bloques de estudio: "Estudiar: …" o "Repasar: …".
 * - Sin alarmas: Orbit ya avisa (D25); el calendario no debe avisar dos veces lo mismo.
 */
import { tokens } from '@/lib/texto';
import { diaLocal, type Dia } from '@/lib/plan/huecos';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';
import type { EventoIcs } from './ics';
import { normalizarNotas } from '@/lib/borrador/notas';
import { leerFecha, notasATexto } from '@/lib/clases/sesion';

export const CONFIG_CALENDARIO = {
  /** Actividades y eventos: desde hace 30 días hasta dentro de un año. */
  diasAtras: 30,
  diasAdelante: 365,
  /** Bloques de estudio: desde hace 14 días. */
  bloquesDiasAtras: 14,
  /** Duración que se muestra para un examen o exposición sin duración conocida. */
  duracionPorDefectoMin: 60,
};

/** Tipos que ocurren a una hora (se rinden o se presentan); los demás vencen a una hora. */
const A_SU_HORA = new Set(['examen', 'exposicion']);

export type ClaseExport = {
  id: string; titulo: string; diaSemana: number; horaInicio: string; horaFin: string; ubicacion: string | null;
  vigenteDesde: Date | null; vigenteHasta: Date | null; materia: string | null; modificadoEn: Date;
  /** Notas para todas las clases (D28): van a la descripción. */
  notas?: unknown;
  /** Días sin clase ("AAAA-MM-DD", D28): se quitan del calendario (EXDATE). */
  sinClase?: string[];
};
export type TareaExport = {
  id: string; titulo: string; tipo: string; fechaLimite: Date; horaDefinida: boolean; duracionMin: number | null;
  descripcion: string | null; materia: string | null; modificadoEn: Date;
};
export type EventoExport = {
  id: string; titulo: string; inicio: Date; fin: Date | null; ubicacion: string | null; descripcion: string | null;
  materia: string | null; modificadoEn: Date;
};
export type BloqueExport = {
  id: string; inicio: Date; fin: Date; motivo: string; tarea: string; materia: string | null; modificadoEn: Date;
};

const MIN = 60_000;

function sumarDias(d: Dia, n: number): Dia {
  const t = new Date(Date.UTC(d.y, d.m - 1, d.d + n));
  return { y: t.getUTCFullYear(), m: t.getUTCMonth() + 1, d: t.getUTCDate() };
}

/** "Parcial 2" + Redes II → "Parcial 2 · Redes II"; "Examen de Redes II" queda igual. */
export function conMateria(titulo: string, materia: string | null): string {
  if (!materia) return titulo;
  const tm = tokens(materia), tt = tokens(titulo);
  return tm.length > 0 && tm.every((t) => tt.includes(t)) ? titulo : `${titulo} · ${materia}`;
}

const valida = (h: string) => /^\d{2}:\d{2}$/.test(h);

export function claseAIcs(c: ClaseExport, zona: string, ahora: Date): EventoIcs | null {
  if (!valida(c.horaInicio) || !valida(c.horaFin) || c.horaFin <= c.horaInicio || c.diaSemana < 1 || c.diaSemana > 7) return null;
  // Primera clase: el primer día de esa semana desde el inicio del semestre (o desde hace una semana si no se sabe)
  const desde = diaLocal(c.vigenteDesde ?? new Date(ahora.getTime() - 7 * 24 * 60 * MIN), zona);
  const primera = sumarDias(desde, (c.diaSemana - desde.diaSemana + 7) % 7);
  const hasta = c.vigenteHasta ? instanteEnZona(diaLocal(c.vigenteHasta, zona), '23:59', zona) : null;
  if (hasta && instanteEnZona(primera, c.horaInicio, zona) > hasta) return null;
  return {
    uid: `clase-${c.id}`,
    resumen: c.titulo,
    inicio: { tipo: 'local', dia: primera, hora: c.horaInicio },
    fin: { tipo: 'local', dia: primera, hora: c.horaFin },
    semanal: true,
    semanalHasta: hasta,
    excepciones: (c.sinClase ?? []).map(leerFecha).filter((d): d is NonNullable<typeof d> => d !== null && d.diaSemana === c.diaSemana),
    descripcion: notasATexto(normalizarNotas(c.notas ?? []) ?? []),
    ubicacion: c.ubicacion,
    categoria: c.materia,
    modificado: c.modificadoEn,
  };
}

export function tareaAIcs(t: TareaExport, zona: string, url: string | null): EventoIcs {
  const base = conMateria(t.titulo, t.materia);
  const aSuHora = A_SU_HORA.has(t.tipo);
  const comun = {
    uid: `tarea-${t.id}`,
    resumen: aSuHora ? base : `Vence: ${base}`,
    descripcion: t.descripcion,
    categoria: t.materia,
    modificado: t.modificadoEn,
    url,
  };
  if (!t.horaDefinida) return { ...comun, inicio: { tipo: 'dia', dia: diaLocal(t.fechaLimite, zona) } };
  if (!aSuHora) return { ...comun, inicio: { tipo: 'instante', fecha: t.fechaLimite } };
  const dura = t.duracionMin && t.duracionMin > 0 ? t.duracionMin : CONFIG_CALENDARIO.duracionPorDefectoMin;
  return {
    ...comun,
    inicio: { tipo: 'instante', fecha: t.fechaLimite },
    fin: { tipo: 'instante', fecha: new Date(t.fechaLimite.getTime() + dura * MIN) },
  };
}

export function eventoAIcs(e: EventoExport): EventoIcs {
  const fin = e.fin && e.fin > e.inicio ? e.fin : new Date(e.inicio.getTime() + 60 * MIN); // igual que los choques: sin fin = 1 h
  return {
    uid: `evento-${e.id}`,
    resumen: conMateria(e.titulo, e.materia),
    inicio: { tipo: 'instante', fecha: e.inicio },
    fin: { tipo: 'instante', fecha: fin },
    descripcion: e.descripcion,
    ubicacion: e.ubicacion,
    categoria: e.materia,
    modificado: e.modificadoEn,
  };
}

export function bloqueAIcs(b: BloqueExport, url: string | null): EventoIcs {
  return {
    uid: `bloque-${b.id}`,
    resumen: `${b.motivo === 'repaso' ? 'Repasar' : 'Estudiar'}: ${conMateria(b.tarea, b.materia)}`,
    inicio: { tipo: 'instante', fecha: b.inicio },
    fin: { tipo: 'instante', fecha: b.fin },
    descripcion: 'Bloque de estudio planificado en Orbit.',
    categoria: b.materia,
    modificado: b.modificadoEn,
    url,
  };
}
