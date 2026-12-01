/**
 * Qué es cada evento importado (D27), decidido por el SISTEMA con reglas, sin IA:
 * - Se repite cada semana → clase fija (o rutina: gimnasio, trabajo). Una clase copiada a mano semana a semana
 *   (3 o más veces, mismo día y hora) se junta en UNA clase fija.
 * - Dice "examen", "parcial", "entrega", "vence", "due"… → actividad (tarea) con su tipo.
 * - Lo demás → evento. Si no hay pistas de si es de la universidad o personal, lo decide la IA (./ia.ts).
 * Se descartan: lo que salió de Orbit, lo cancelado, lo que ya pasó, lo que está a más de 4 meses,
 * las repeticiones diarias y los "se abre" de Moodle.
 * Código puro: scripts/probar-importar.ts.
 */
import { createHash } from 'node:crypto';
import { tokens } from '@/lib/texto';
import { diaLocal, type Dia } from '@/lib/plan/huecos';
import { instanteEnZona, HORA_POR_TIPO } from '@/lib/fechas/resolverFecha';
import { partesEnZona } from '@/lib/borrador/enriquecer';
import { SUFIJO_UID } from '@/lib/calendario/ics';
import type { EventoLeido } from './lector';

export type TipoTarea = 'examen' | 'tarea' | 'entrega' | 'proyecto' | 'exposicion';
/** Cómo se decidió la clase: por repetirse, por copias semanales, por una palabra del título, o sin pistas. */
export type Pista = 'semanal' | 'copias' | 'palabra' | 'duda';

export type Candidato = {
  n: number;
  clase: 'evento_fijo' | 'tarea' | 'evento';
  titulo: string;
  tipo: TipoTarea | null;
  pista: Pista;
  /** true = de la universidad, false = personal, null = no se sabe (pregunta a la IA). */
  academico: boolean | null;
  // tarea y evento
  uid: string | null;
  inicio: Date | null;
  fin: Date | null;
  horaDefinida: boolean;
  duracionMin: number | null;
  todoElDia: boolean;
  // evento_fijo
  diasSemana: number[];
  hora: string | null;
  horaFin: string | null;
  vigenciaDesde: Date | null;
  vigenciaHasta: Date | null;
  /** UID externo de cada día (una clase de lunes y miércoles se guarda como dos clases fijas). */
  uidPorDia: Record<number, string>;
  ubicacion: string | null;
  descripcion: string | null;
  categoria: string | null;
};

export type Ignorados = {
  pasados: number; lejanos: number; deOrbit: number; cancelados: number; diarios: number; aperturas: number; excepciones: number;
};

export const CONFIG_IMPORTAR = {
  /** Eventos sueltos: hasta 4 meses adelante. */
  diasAdelante: 120,
  /** Copias de una misma clase para juntarlas en una clase fija. */
  copiasMinimas: 3,
  /** Una clase o rutina dura como máximo esto (más es otra cosa: un viaje, un turno de noche). */
  horasMaxClase: 8,
  /** Máximo de ocurrencias por serie no semanal (cumpleaños, cada 2 semanas, mensual). */
  ocurrenciasPorSerie: 12,
  /** Ítems que se muestran como máximo (primero el horario y lo más cercano). */
  maxItems: 300,
};

// ─────────────────────────── Palabras ───────────────────────────
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

const R_EXPOSICION = /\b(exposicion|defensa|presentacion|disertacion|sustentacion)\b/;
const R_EXAMEN = /\b(examen|examenes|parcial|parciales|quiz|cuestionario|control|prueba|evaluacion|test|exam|midterm|recuperatorio|2da instancia|segunda instancia)\b/;
const R_PROYECTO = /\b(proyecto|project)\b/;
const R_ENTREGA = /\b(entrega|entregar|vence|vencimiento|due|deadline|plazo|informe|ensayo|monografia|reporte|assignment|trabajo practico|tp ?\d+)\b/;
const R_TAREA = /\b(tarea|homework|deber|ejercicios|practico ?\d+|practica ?\d+)\b/;
const R_APERTURA = /\b(se abre|opens|apertura de|abre el)\b/;
const R_ACADEMICO = /\b(clase|clases|class|lecture|catedra|teoria|practica|laboratorio|lab|tutoria|ayudantia|auxiliatura|seminario|charla|conferencia|congreso|feria|taller|webinar|consulta|grupo de estudio|reunion de grupo|universidad|facultad|carrera|inscripcion|inscripciones|matricula|semestre|materia|docente|ing)\b/;
const R_PERSONAL = /\b(cumpleanos|cumple|aniversario|gym|gimnasio|crossfit|futbol|fulbito|basquet|natacion|correr|yoga|medico|doctor|dentista|odontologo|cena|almuerzo|desayuno|viaje|vuelo|fiesta|boda|matrimonio|misa|iglesia|turno|partido|concierto|cine|vacaciones|feriado)\b/;

export function tipoPorPalabras(titulo: string): TipoTarea | null {
  const t = norm(titulo);
  if (R_PERSONAL.test(t)) return null; // "Control médico" no es un examen
  if (R_EXPOSICION.test(t)) return 'exposicion';
  if (R_EXAMEN.test(t)) return 'examen';
  if (R_PROYECTO.test(t) && R_ENTREGA.test(t)) return 'proyecto';
  if (R_ENTREGA.test(t)) return 'entrega';
  if (R_TAREA.test(t)) return 'tarea';
  return null;
}

export function academicoPorPalabras(titulo: string, categoria: string | null): boolean | null {
  const t = norm(titulo);
  if (R_PERSONAL.test(t)) return false;
  if (categoria || R_ACADEMICO.test(t)) return true;
  return null;
}

/** Quita lo que agrega Moodle o Classroom: "«Tarea 1» vence", "Assignment 4 is due", "Se cierra Cuestionario 2". */
export function limpiarTitulo(titulo: string): string {
  const limpio = titulo
    .replace(/\s*(is due|is due to be graded|vence|esta en fecha de entrega|está en fecha de entrega|se cierra|closes|due)\s*\.?$/i, '')
    .replace(/^(se cierra|cierre de|vencimiento de|vence|fecha l[ií]mite( de)?|closes|due)\s*:?\s+/i, '')
    .replace(/^[«"“']\s*|\s*[»"”']$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return limpio || titulo.trim();
}

// ─────────────────────────── Utilidades ───────────────────────────
const MIN = 60_000, DIA = 86_400_000;
const hash = (s: string) => createHash('sha1').update(s).digest('hex').slice(0, 16);
const claveTitulo = (t: string) => tokens(t).join(' ') || norm(t).trim();
const semanaDe = (d: Date) => Math.floor((d.getTime() + 3 * DIA) / (7 * DIA)); // número de semana (lunes a domingo, UTC aprox.)

type Serie = {
  titulo: string; hora: string; horaFin: string; dias: Map<number, string>; // día → uid
  desde: Date; hasta: Date | null; ubicacion: string | null; descripcion: string | null; categoria: string | null; pista: Pista;
};

type Unico = {
  uid: string; titulo: string; inicio: Date; fin: Date; todoElDia: boolean; diaInicio: Dia | null; diaFin: Dia | null;
  duracionMs: number; ubicacion: string | null; descripcion: string | null; categoria: string | null;
};

export type OpcionesClasificar = { zona: string; ahora: Date };

export function clasificar(eventos: EventoLeido[], o: OpcionesClasificar): { candidatos: Candidato[]; ignorados: Ignorados } {
  const { zona, ahora } = o;
  const hoy0 = instanteEnZona(diaLocal(ahora, zona), '00:00', zona);
  const ventanaHasta = new Date(hoy0.getTime() + CONFIG_IMPORTAR.diasAdelante * DIA);
  const ignorados: Ignorados = { pasados: 0, lejanos: 0, deOrbit: 0, cancelados: 0, diarios: 0, aperturas: 0, excepciones: 0 };
  const series: Serie[] = [];
  const unicos: Unico[] = [];

  for (const e of eventos) {
    if (e.cancelado) { ignorados.cancelados++; continue; }
    if (e.uid.endsWith(SUFIJO_UID)) { ignorados.deOrbit++; continue; }
    if (e.excepcion) { ignorados.excepciones++; continue; }
    if (R_APERTURA.test(norm(e.titulo))) { ignorados.aperturas++; continue; }
    const categoria = e.categorias[0] ?? null;

    const r = e.repeticion;
    if (r) {
      const corta = !e.todoElDia && e.duracionMs > 0 && e.duracionMs <= CONFIG_IMPORTAR.horasMaxClase * 3_600_000;
      if (r.semanal && corta) {
        if (r.ultima && r.ultima < hoy0) { ignorados.pasados++; continue; }
        const dias = new Map<number, string>();
        let hora: string | null = null, horaFin: string | null = null;
        for (const p of r.primeras) {
          const a = partesEnZona(p, zona), b = partesEnZona(new Date(p.getTime() + e.duracionMs), zona);
          if (b.hhmm <= a.hhmm) continue; // cruza la medianoche: no es una clase
          if (hora === null) { hora = a.hhmm; horaFin = b.hhmm; }
          if (a.hhmm === hora && b.hhmm === horaFin) dias.set(a.diaSemana, `${e.uid}|${a.diaSemana}`);
        }
        if (hora && horaFin && dias.size > 0) {
          series.push({
            titulo: e.titulo, hora, horaFin, dias, desde: e.inicio, hasta: r.ultima,
            ubicacion: e.ubicacion, descripcion: e.descripcion, categoria, pista: 'semanal',
          });
        }
        continue;
      }
      if (r.frecuencia === 'DAILY' || r.frecuencia === 'HOURLY' || r.frecuencia === 'MINUTELY') { ignorados.diarios++; continue; }
      // Otras repeticiones (cumpleaños, cada 2 semanas, mensual): cada vez dentro de la ventana es un evento suelto
      if (r.enVentana.length === 0) { ignorados.pasados++; continue; }
      for (const inicio of r.enVentana.slice(0, CONFIG_IMPORTAR.ocurrenciasPorSerie)) {
        const diaInicio = e.todoElDia ? diaLocal(inicio, zona) : null;
        unicos.push({
          uid: `${e.uid}#${inicio.toISOString().slice(0, 10)}`, titulo: e.titulo, inicio, fin: new Date(inicio.getTime() + e.duracionMs),
          todoElDia: e.todoElDia, diaInicio, diaFin: diaInicio && e.diaInicio && e.diaFin
            ? diaLocal(new Date(inicio.getTime() + (Date.UTC(e.diaFin.y, e.diaFin.m - 1, e.diaFin.d) - Date.UTC(e.diaInicio.y, e.diaInicio.m - 1, e.diaInicio.d))), zona)
            : diaInicio,
          duracionMs: e.duracionMs, ubicacion: e.ubicacion, descripcion: e.descripcion, categoria,
        });
      }
      continue;
    }
    unicos.push({
      uid: e.uid, titulo: e.titulo, inicio: e.inicio, fin: e.fin, todoElDia: e.todoElDia, diaInicio: e.diaInicio, diaFin: e.diaFin,
      duracionMs: e.duracionMs, ubicacion: e.ubicacion, descripcion: e.descripcion, categoria,
    });
  }

  // ── Clases copiadas a mano semana a semana → una clase fija ──
  const grupos = new Map<string, { u: Unico; dia: number; hora: string; horaFin: string }[]>();
  for (const u of unicos) {
    if (u.todoElDia || u.duracionMs <= 0 || u.duracionMs > CONFIG_IMPORTAR.horasMaxClase * 3_600_000) continue;
    if (tipoPorPalabras(u.titulo)) continue; // "Quiz" cada lunes son quizzes, no una clase
    const a = partesEnZona(u.inicio, zona), b = partesEnZona(u.fin, zona);
    if (b.hhmm <= a.hhmm) continue;
    const clave = `${claveTitulo(u.titulo)}|${a.diaSemana}|${a.hhmm}|${b.hhmm}`;
    const g = grupos.get(clave) ?? [];
    g.push({ u, dia: a.diaSemana, hora: a.hhmm, horaFin: b.hhmm });
    grupos.set(clave, g);
  }
  const enCopias = new Set<Unico>();
  for (const [clave, g] of grupos) {
    const semanas = new Set(g.map((x) => semanaDe(x.u.inicio)));
    if (g.length < CONFIG_IMPORTAR.copiasMinimas || semanas.size < CONFIG_IMPORTAR.copiasMinimas) continue;
    g.forEach((x) => enCopias.add(x.u));
    const ordenadas = g.map((x) => x.u.inicio).sort((a, b) => a.getTime() - b.getTime());
    const ultima = ordenadas[ordenadas.length - 1];
    if (ultima < hoy0) { ignorados.pasados += g.length; continue; }
    series.push({
      titulo: g[0].u.titulo, hora: g[0].hora, horaFin: g[0].horaFin,
      dias: new Map([[g[0].dia, `copias:${hash(clave)}|${g[0].dia}`]]),
      desde: ordenadas[0], hasta: ultima, ubicacion: g[0].u.ubicacion, descripcion: g[0].u.descripcion, categoria: g[0].u.categoria,
      pista: 'copias',
    });
  }

  // ── Juntar series con el mismo nombre y horario (Redes lunes + miércoles = una clase de dos días) ──
  const juntas = new Map<string, Serie>();
  for (const s of series) {
    const clave = `${claveTitulo(s.titulo)}|${s.hora}|${s.horaFin}`;
    const ya = juntas.get(clave);
    if (!ya) { juntas.set(clave, { ...s, dias: new Map(s.dias) }); continue; }
    for (const [d, uid] of s.dias) if (!ya.dias.has(d)) ya.dias.set(d, uid);
    if (s.desde < ya.desde) ya.desde = s.desde;
    ya.hasta = ya.hasta === null || s.hasta === null ? null : (s.hasta > ya.hasta ? s.hasta : ya.hasta);
    ya.ubicacion ??= s.ubicacion;
    ya.categoria ??= s.categoria;
    if (s.pista === 'semanal') ya.pista = 'semanal';
  }

  const candidatos: Candidato[] = [];
  const base = {
    uid: null, inicio: null, fin: null, horaDefinida: true, duracionMin: null, todoElDia: false, tipo: null,
    diasSemana: [] as number[], hora: null, horaFin: null, vigenciaDesde: null, vigenciaHasta: null, uidPorDia: {},
  };
  const clasesOrdenadas = [...juntas.values()].sort((a, b) =>
    Math.min(...a.dias.keys()) - Math.min(...b.dias.keys()) || a.hora.localeCompare(b.hora));
  for (const s of clasesOrdenadas) {
    const titulo = s.titulo.trim();
    candidatos.push({
      ...base, n: 0, clase: 'evento_fijo', titulo, pista: s.pista,
      academico: academicoPorPalabras(titulo, s.categoria),
      diasSemana: [...s.dias.keys()].sort((a, b) => a - b), hora: s.hora, horaFin: s.horaFin,
      vigenciaDesde: instanteEnZona(diaLocal(s.desde, zona), '00:00', zona),
      vigenciaHasta: s.hasta ? instanteEnZona(diaLocal(s.hasta, zona), '23:59', zona) : null,
      uidPorDia: Object.fromEntries(s.dias),
      ubicacion: s.ubicacion, descripcion: s.descripcion, categoria: s.categoria,
    });
  }

  // ── Eventos sueltos: actividad (tarea) o evento ──
  const sueltos: Candidato[] = [];
  for (const u of unicos) {
    if (enCopias.has(u)) continue;
    if (u.fin < hoy0 || (u.duracionMs === 0 && u.inicio < hoy0)) { ignorados.pasados++; continue; }
    if (u.inicio > ventanaHasta) { ignorados.lejanos++; continue; }
    const tipo = tipoPorPalabras(u.titulo);
    const titulo = limpiarTitulo(u.titulo);
    const comun = { ...base, n: 0, uid: u.uid, titulo, ubicacion: u.ubicacion, descripcion: u.descripcion, categoria: u.categoria, todoElDia: u.todoElDia };
    if (tipo) {
      const horaDefinida = !u.todoElDia;
      const inicio = u.todoElDia && u.diaInicio ? instanteEnZona(u.diaInicio, HORA_POR_TIPO[tipo] ?? '23:59', zona) : u.inicio;
      const aSuHora = tipo === 'examen' || tipo === 'exposicion';
      const dura = Math.round(u.duracionMs / MIN);
      sueltos.push({
        ...comun, clase: 'tarea', tipo, pista: 'palabra', academico: true, inicio, horaDefinida,
        duracionMin: aSuHora && horaDefinida && dura >= 5 && dura <= 600 ? dura : null,
      });
      continue;
    }
    const academico = academicoPorPalabras(u.titulo, u.categoria);
    const fin = u.todoElDia && u.diaFin ? instanteEnZona(u.diaFin, '23:59', zona) : u.duracionMs > 0 ? u.fin : null;
    // Sin palabra de examen o entrega no se sabe si se rinde o se asiste ("Lab 3 BD"): "duda" (si es académico, lo ve la IA)
    sueltos.push({
      ...comun, clase: 'evento', pista: 'duda', academico,
      inicio: u.inicio, fin, horaDefinida: !u.todoElDia,
    });
  }
  sueltos.sort((a, b) => a.inicio!.getTime() - b.inicio!.getTime());
  // Primero el horario, luego lo más cercano; tope para no mandar una lista infinita
  const todos = [...candidatos, ...sueltos.filter((c) => c.clase === 'tarea'), ...sueltos.filter((c) => c.clase === 'evento')]
    .slice(0, CONFIG_IMPORTAR.maxItems);
  ignorados.lejanos += candidatos.length + sueltos.length - todos.length;
  todos.forEach((c, i) => { c.n = i; });
  return { candidatos: todos, ignorados };
}
