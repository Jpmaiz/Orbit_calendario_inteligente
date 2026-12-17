/**
 * Horas de la semana por materia o proyecto (D30): suma los bloques del plan (aceptados o cumplidos).
 * "Hechas" = la parte que ya pasó (Orbit da por hecho un bloque aceptado cuando termina, como en el resto del plan);
 * "planificadas" = todo lo de la semana. Sirve para estudiantes ("¿cuánto le di a Redes?") y para profesionales
 * (horas por cliente, exportables en CSV). Código puro: scripts/probar-inicio.ts.
 */
import { instanteEnZona } from '@/lib/fechas/resolverFecha';
import { diaSemana, esFecha, hoyEn, sumarDias } from '@/lib/plazos/habiles';

export type BloqueHoras = {
  inicio: Date;
  fin: Date;
  tarea: string;
  materia: { id: string; nombre: string; color: string } | null;
};

export type FilaHoras = {
  materiaId: string | null;   // null = actividades sin materia o proyecto
  nombre: string | null;
  color: string | null;
  hechas: number;             // horas, con un decimal
  planificadas: number;
};

const MIN = 60_000;
const horas = (min: number) => Math.round(min / 6) / 10;

/** Lunes 00:00 a lunes siguiente 00:00 de la semana que contiene `fecha` (YYYY-MM-DD), en la zona del usuario. */
export function semanaDe(fecha: string, zona: string) {
  const lunes = sumarDias(fecha, 1 - diaSemana(fecha));
  const siguiente = sumarDias(lunes, 7);
  const aInstante = (f: string) => {
    const [y, m, d] = f.split('-').map(Number);
    return instanteEnZona({ y, m, d }, '00:00', zona);
  };
  return { lunes, domingo: sumarDias(lunes, 6), inicio: aInstante(lunes), fin: aInstante(siguiente) };
}

/** Fecha pedida (?semana=YYYY-MM-DD) o hoy en la zona del usuario. null = fecha inválida. */
export function fechaDeSemana(v: string | null, zona: string, ahora = new Date()): string | null {
  if (v === null || v === '') return hoyEn(zona, ahora);
  return esFecha(v) ? v : null;
}

export function resumirHoras(bloques: BloqueHoras[], rango: { inicio: Date; fin: Date }, ahora: Date) {
  const grupos = new Map<string, FilaHoras & { hechasMin: number; planMin: number }>();
  let hechasMin = 0;
  let planMin = 0;
  for (const b of bloques) {
    const ini = Math.max(b.inicio.getTime(), rango.inicio.getTime());
    const fin = Math.min(b.fin.getTime(), rango.fin.getTime());
    if (fin <= ini) continue;
    const plan = (fin - ini) / MIN;
    const hecho = Math.max(0, Math.min(fin, ahora.getTime()) - ini) / MIN;
    const clave = b.materia?.id ?? '';
    const g = grupos.get(clave) ?? {
      materiaId: b.materia?.id ?? null, nombre: b.materia?.nombre ?? null, color: b.materia?.color ?? null,
      hechas: 0, planificadas: 0, hechasMin: 0, planMin: 0,
    };
    g.hechasMin += hecho;
    g.planMin += plan;
    grupos.set(clave, g);
    hechasMin += hecho;
    planMin += plan;
  }
  const filas: FilaHoras[] = [...grupos.values()]
    .sort((a, b) => (a.materiaId === null ? 1 : b.materiaId === null ? -1 : b.planMin - a.planMin))
    .map(({ materiaId, nombre, color, hechasMin: h, planMin: p }) => ({ materiaId, nombre, color, hechas: horas(h), planificadas: horas(p) }));
  return { total: { hechas: horas(hechasMin), planificadas: horas(planMin) }, porMateria: filas };
}

const celda = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/**
 * CSV para Excel en español: separado por ";", decimales con coma y BOM (para que se vean las tildes).
 * Una fila por bloque, ordenadas por fecha.
 */
export function horasACsv(
  bloques: BloqueHoras[],
  rango: { inicio: Date; fin: Date },
  ahora: Date,
  zona: string,
  palabras: { materia: string; tarea: string },
): string {
  const fecha = new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' });
  const hora = new Intl.DateTimeFormat('en-GB', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const filas = bloques
    .map((b) => ({ ...b, ini: new Date(Math.max(b.inicio.getTime(), rango.inicio.getTime())), fin: new Date(Math.min(b.fin.getTime(), rango.fin.getTime())) }))
    .filter((b) => b.fin > b.ini)
    .sort((a, b) => a.ini.getTime() - b.ini.getTime())
    .map((b) => [
      fecha.format(b.ini), hora.format(b.ini), hora.format(b.fin),
      b.materia?.nombre ?? 'Sin asignar', b.tarea,
      String(horas((b.fin.getTime() - b.ini.getTime()) / MIN)).replace('.', ','),
      b.fin <= ahora ? 'Hecho' : 'Planificado',
    ].map(celda).join(';'));
  const cabecera = ['Fecha', 'Desde', 'Hasta', palabras.materia, palabras.tarea, 'Horas', 'Estado'].join(';');
  return '\uFEFF' + [cabecera, ...filas].join('\r\n') + '\r\n';
}
