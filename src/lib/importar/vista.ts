/**
 * Lo que se le muestra al usuario antes de importar (D27): cada candidato cruzado con lo que YA tiene en Orbit.
 * Todo lo decide el sistema (la IA solo aportó, si hizo falta, si algo es de la universidad, su tipo y su materia):
 * - Materia: por código, alias, nombre o la categoría de Moodle. Nunca se crea dos veces la misma.
 * - Duplicados: mismo UID (otra importación) → "ya está" o "cambió"; misma clase, tarea o evento creado de otra forma
 *   (foto del horario, mensaje) → "ya está"; parecido → "¿es la misma?"; repetido dentro del mismo archivo → se omite.
 * - Horario cambiado: la misma materia, el mismo día, otra hora → se pregunta antes de cambiarla.
 * - Choques con otra clase o evento: se avisan, no se bloquean.
 * Código puro: scripts/probar-importar.ts.
 */
import { tokens } from '@/lib/texto';
import { compararConCandidatos, preguntaDuplicado } from '@/lib/tareas/comparar';
import {
  choquesDeEvento, esMismaClase, nombreDia, normalizarCodigo, normalizarNombre, partesEnZona, proponerMateria, revisarClase,
  type AliasUsuario, type Choque, type ClaseFija, type MateriaUsuario, type PropuestaMateria,
} from '@/lib/borrador/enriquecer';
import type { Candidato, TipoTarea } from './clasificar';

export type ClaseOrbit = ClaseFija & { uidExterno: string | null; eliminadoEn: Date | null };
export type EventoOrbit = {
  id: string; titulo: string; inicio: Date; fin: Date | null; materiaId: string | null; uidExterno: string | null; eliminadoEn: Date | null;
};
export type TareaOrbit = {
  id: string; titulo: string; tipo: string; fechaLimite: Date; horaDefinida: boolean; materiaId: string | null;
  materiaNombre: string | null; estado: string; uidExterno: string | null; eliminadoEn: Date | null;
};

export type ContextoImportacion = {
  zona: string;
  ahora: Date;
  materias: MateriaUsuario[];
  alias: AliasUsuario[];
  /** Clases fijas no borradas, más las borradas que tienen un UID de este archivo. */
  clases: ClaseOrbit[];
  /** Eventos de la ventana, más los que tienen un UID de este archivo (aunque estén borrados). */
  eventos: EventoOrbit[];
  /** Tareas pendientes de la ventana, más las que tienen un UID de este archivo (aunque estén borradas o hechas). */
  tareas: TareaOrbit[];
  periodo: { nombre: string; inicio: Date; fin: Date } | null;
};

/** Lo que dijo la IA de un candidato (ya validado: la materia es una del usuario). */
export type LecturaIA = { academico: boolean; clase: 'tarea' | 'evento' | null; tipo: TipoTarea | null; materiaId: string | null };

export type Estado = 'nuevo' | 'ya_esta' | 'actualiza' | 'parecido' | 'horario_cambio' | 'borrado';
export type Grupo = 'horario' | 'actividades' | 'eventos' | 'personales';

export type ReferenciaClase = { id: string; dia: number; accion: 'ya' | 'cambia' | 'borrado'; antes: string };

export type ItemImportado = {
  indice: number;
  grupo: Grupo;
  clase: 'evento_fijo' | 'tarea' | 'evento';
  titulo: string;
  tipo: TipoTarea | null;
  /** false = el tipo lo dedujo la IA o no se sabe: el front deja cambiarlo con un toque. */
  tipoSeguro: boolean;
  inicio: string | null;
  fin: string | null;
  horaDefinida: boolean;
  duracionMin: number | null;
  diasSemana: number[];
  hora: string | null;
  horaFin: string | null;
  vigencia: { desde: string; hasta: string | null } | null;
  ubicacion: string | null;
  descripcion: string | null;
  materiaPropuesta: PropuestaMateria;
  /** Clase sin materia: nombre que tendría si el usuario toca "Es una materia". */
  materiaSiEsClase: string | null;
  estado: Estado;
  /** Frase lista para mostrar ("Ya está en Orbit", "Cambió la fecha: …", "¿Es la misma…?"). */
  detalle: string | null;
  choques: Choque[];
  /** Marcado por defecto. */
  incluir: boolean;
  /** Cómo se decidió qué es: por reglas o con ayuda de la IA. */
  origen: 'regla' | 'ia';
  /** Solo backend: no viaja al front. */
  interno: {
    uid: string | null;
    uidPorDia: Record<number, string>;
    /** Nombre de materia que trae el archivo (para aprender el alias si el usuario elige otra). */
    materiaDetectada: string | null;
    referencia: { modelo: 'tarea' | 'evento'; id: string } | null;
    clases: ReferenciaClase[];
    diasNuevos: number[];
  };
};

const MIN = 60_000, HORA = 3_600_000;
const ZONA_FMT = (zona: string) => new Intl.DateTimeFormat('es-BO', {
  timeZone: zona, weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const DIA_FMT = (zona: string) => new Intl.DateTimeFormat('es-BO', { timeZone: zona, weekday: 'short', day: 'numeric', month: 'short' });

/** "SIS-311 Redes de Computadoras II (P1)" → { nombre: "Redes de Computadoras II", codigo: "SIS-311" } */
export function leerCategoria(cat: string): { nombre: string | null; codigo: string | null } {
  const codigo = cat.match(/\b([A-Za-z]{2,4})[- ]?(\d{3})\b/);
  const nombre = cat
    .replace(/\b[A-Za-z]{2,4}[- ]?\d{3}\b/g, '')
    .replace(/\((p|par|paralelo|grupo|g)\s*\.?\s*\w{1,3}\)/gi, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/\b(I|II)[-/]20\d\d\b|\b20\d\d\b/g, '')
    .replace(/^[\s:–—-]+|[\s:–—-]+$/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return { nombre: nombre || null, codigo: codigo ? `${codigo[1].toUpperCase()}-${codigo[2]}` : null };
}

/** "Redes II · Práctica", "Redes II - Lab", "Redes II (Teoría)" → "Redes II": la parte de la clase no es otra materia. */
export function nombreMateriaDe(titulo: string): string {
  const n = titulo
    .replace(/\s*[[(][^\])]*[\])]\s*$/g, (m) => (/(teor|pr[aá]ct|lab|ayud|aux|grupo|paralelo|virtual|presencial)/i.test(m) ? '' : m))
    .replace(/\s*[·|–—-]\s*(teor[ií]a|pr[aá]ctica|laboratorio|lab|ayudant[ií]a|auxiliatura|grupo \w+|paralelo \w+|virtual|presencial)\s*$/i, '')
    .replace(/^(clase( virtual| presencial)?|clases|tutor[ií]a|ayudant[ií]a|auxiliatura|consulta|laboratorio|lab|pr[aá]ctica|teor[ií]a)\s*(de|:|-|–)?\s*/i, '')
    .trim();
  return n || titulo.trim();
}

/** Palabras de nombres de materia que no identifican a ninguna. */
const GENERICAS = new Set(['introduccion', 'fundamentos', 'general', 'aplicada', 'aplicado', 'avanzado', 'avanzada', 'basico', 'basica',
  'teoria', 'practica', 'laboratorio', 'clase', 'grupo', 'paralelo', 'materia', 'curso', 'nivel', 'sistemas', 'ingenieria']);

/** Materias cuyo nombre (o alias) está completo dentro del título: "Parcial 2 Redes de Computadoras II". */
function materiaEnTitulo(titulo: string, materias: MateriaUsuario[], alias: AliasUsuario[]): PropuestaMateria | null {
  const tt = tokens(titulo);
  const codigo = titulo.match(/\b([A-Za-z]{2,4})[- ]?(\d{3})\b/);
  if (codigo) {
    const c = normalizarCodigo(codigo[0]);
    const m = materias.find((x) => x.codigo && normalizarCodigo(x.codigo) === c);
    if (m) return { accion: 'vincular', materiaId: m.id, nombre: m.nombre, seguro: true, alternativas: [] };
  }
  const puntajes = new Map<string, number>();
  for (const m of materias) {
    const tm = tokens(m.nombre);
    if (tm.length && tm.every((t) => tt.includes(t))) puntajes.set(m.id, Math.max(puntajes.get(m.id) ?? 0, tm.length));
  }
  for (const a of alias) {
    const ta = a.alias.split(' ').filter(Boolean);
    if (ta.length && ta.every((t) => tt.includes(t))) puntajes.set(a.materiaId, Math.max(puntajes.get(a.materiaId) ?? 0, ta.length));
  }
  const orden = [...puntajes.entries()].sort((a, b) => b[1] - a[1]);
  if (!orden.length) {
    // Una palabra que solo tiene UNA materia ("Parcial 2 Redes" → Redes de Computadoras II): se propone sin darla por segura
    const cuantas = new Map<string, number>();
    const porMateria = materias.map((m) => ({ m, t: tokens(m.nombre).filter((x) => x.length >= 4 && !/^\d+$/.test(x) && !GENERICAS.has(x)) }));
    porMateria.forEach(({ t }) => t.forEach((x) => cuantas.set(x, (cuantas.get(x) ?? 0) + 1)));
    const con = porMateria.filter(({ t }) => t.some((x) => cuantas.get(x) === 1 && tt.includes(x)));
    if (con.length !== 1) return null;
    return { accion: 'vincular', materiaId: con[0].m.id, nombre: con[0].m.nombre, seguro: false, alternativas: [] };
  }
  const mejor = materias.find((m) => m.id === orden[0][0]);
  if (!mejor) return null;
  const empatadas = orden.filter((o) => o[1] === orden[0][1]).slice(1);
  return {
    accion: 'vincular', materiaId: mejor.id, nombre: mejor.nombre, seguro: empatadas.length === 0,
    alternativas: empatadas.map((o) => materias.find((m) => m.id === o[0])!).filter(Boolean).map(({ id, nombre }) => ({ id, nombre })),
  };
}

/**
 * Abreviatura de UNA materia del usuario: "Ing Datos" → Ingeniería de Datos, "Arq Software" → Arquitectura de Software,
 * "IO II" → Investigación Operativa II (siglas). Cada palabra del título es el inicio de una palabra de la materia (o sus
 * iniciales) y los números coinciden.
 */
export function materiaAbreviada(titulo: string, materias: MateriaUsuario[]): MateriaUsuario | null {
  const tt = tokens(titulo);
  if (!tt.length) return null;
  const coincide = (m: MateriaUsuario) => {
    const tm = tokens(m.nombre);
    const numsM = tm.filter((x) => /^\d+$/.test(x)), numsT = tt.filter((x) => /^\d+$/.test(x));
    if (numsT.some((n) => !numsM.includes(n))) return false;
    const palabras = tt.filter((x) => !/^\d+$/.test(x));
    if (!palabras.length) return false;
    const letras = tm.filter((x) => !/^\d+$/.test(x));
    const iniciales = letras.map((x) => x[0]).join('');
    let usadas = 0;
    for (const p of palabras) {
      if (p.length >= 2 && letras.some((x) => x !== p && x.startsWith(p))) { usadas++; continue; }
      if (letras.includes(p)) { usadas++; continue; }
      if (p.length >= 2 && iniciales.includes(p)) { usadas++; continue; }
      return false;
    }
    // Al menos una abreviatura de verdad (no solo palabras enteras: eso ya lo ve proponerMateria)
    return usadas > 0 && palabras.some((p) => !letras.includes(p));
  };
  const todas = materias.filter(coincide);
  return todas.length === 1 ? todas[0] : null;
}

function detectarMateria(c: Candidato, ctx: ContextoImportacion, ia: LecturaIA | undefined) {
  const { materias, alias } = ctx;
  let propuesta: PropuestaMateria = { accion: 'ninguna' };
  let detectada: string | null = null;
  let siEsClase: string | null = null;

  // Algo personal (gimnasio, cena) no es de ninguna materia
  if (c.academico === false && !c.categoria) return { propuesta, detectada, siEsClase };
  // 1) Categoría (Moodle pone el curso): puede vincular o proponer crear
  if (c.categoria) {
    const cat = leerCategoria(c.categoria);
    const p = proponerMateria(cat.nombre, cat.codigo, materias, alias);
    if (p.accion === 'vincular' || p.accion === 'crear') { propuesta = p; detectada = cat.nombre; }
  }
  // 2) La materia está escrita en el título (o su código)
  if (propuesta.accion === 'ninguna') {
    const p = materiaEnTitulo(c.titulo, materias, alias);
    if (p) propuesta = p;
  }
  // 3) Una clase fija ES una materia: por su nombre (sin "· Práctica")
  if (propuesta.accion === 'ninguna' && c.clase === 'evento_fijo' && c.academico !== false) {
    const nombre = nombreMateriaDe(c.titulo);
    const p = proponerMateria(nombre, null, materias, alias);
    const abreviada = p.accion === 'crear' ? materiaAbreviada(nombre, materias) : null;
    if (p.accion === 'vincular') { propuesta = p; detectada = nombre; }
    else if (abreviada) {
      propuesta = { accion: 'vincular', materiaId: abreviada.id, nombre: abreviada.nombre, seguro: false, alternativas: [] };
      detectada = nombre;
    }
    else if (c.academico === true || ia?.academico === true) {
      if (p.accion === 'crear') { propuesta = p; detectada = nombre; }
    } else {
      siEsClase = nombre; // sin pistas: el usuario decide con un toque
    }
  }
  // 4) La IA reconoció la materia ("Ing Datos" → Ingeniería de Datos): se propone sin darla por segura
  if (ia?.materiaId && (propuesta.accion === 'ninguna' || propuesta.accion === 'crear')) {
    const m = materias.find((x) => x.id === ia.materiaId);
    if (m) {
      propuesta = { accion: 'vincular', materiaId: m.id, nombre: m.nombre, seguro: false, alternativas: [] };
      if (c.clase === 'evento_fijo') detectada = nombreMateriaDe(c.titulo);
      siEsClase = null;
    }
  }
  if (propuesta.accion !== 'ninguna') siEsClase = null;
  return { propuesta, detectada, siEsClase };
}

/**
 * Qué candidatos necesitan a la IA: eventos sin pistas (¿universidad o personal? ¿se rinde o se asiste?)
 * y lo académico que no se pudo unir a una materia del usuario (si tiene materias).
 */
export function necesitanIA(candidatos: Candidato[], ctx: ContextoImportacion): Candidato[] {
  return candidatos.filter((c) => {
    if (c.academico === false) return false;
    // Un evento sin palabra de examen o entrega: ¿es de la universidad? ¿se rinde o se asiste?
    if (c.clase === 'evento' && c.pista === 'duda') return true;
    const { propuesta } = detectarMateria(c, ctx, undefined);
    if (propuesta.accion === 'vincular' && propuesta.seguro) return false; // su materia ya dice que es de la universidad
    if (c.academico === null) return true;
    return ctx.materias.length > 0; // sin materia segura: quizá es una abreviatura ("Ing Datos")
  });
}

const mismoTitulo = (a: string, b: string) => normalizarNombre(a) === normalizarNombre(b);
const materiaIdDe = (p: PropuestaMateria) => (p.accion === 'vincular' ? p.materiaId : null);
const claveMateria = (p: PropuestaMateria, titulo: string) =>
  p.accion === 'vincular' ? `id:${p.materiaId}` : p.accion === 'crear' ? `n:${p.clave}` : `t:${normalizarNombre(titulo)}`;

export function armarVista(
  candidatos: Candidato[], ctx: ContextoImportacion, ia: Map<number, LecturaIA>,
): ItemImportado[] {
  const { zona, ahora } = ctx;
  const fmt = ZONA_FMT(zona), fmtDia = DIA_FMT(zona);
  const cuando = (d: Date, conHora: boolean) => (conHora ? fmt : fmtDia).format(d);
  const vivas = ctx.clases.filter((c) => !c.eliminadoEn && (!c.vigenteHasta || c.vigenteHasta >= ahora));
  const eventosVivos = ctx.eventos.filter((e) => !e.eliminadoEn);
  const tareasVivas = ctx.tareas.filter((t) => !t.eliminadoEn && t.estado === 'pendiente');

  // Materia de cada candidato (primera pasada: la necesita "horario cambiado")
  const materias = candidatos.map((c) => detectarMateria(c, ctx, ia.get(c.n)));
  // Clases que trae el archivo, por materia y día: si una ya está, no es un "cambio de horario"
  const enArchivo = new Set<string>();
  candidatos.forEach((c, i) => {
    if (c.clase !== 'evento_fijo') return;
    const mid = materiaIdDe(materias[i].propuesta);
    if (mid) for (const d of c.diasSemana) enArchivo.add(`${mid}|${d}|${c.hora}|${c.horaFin}`);
  });

  const tareasAceptadas: { titulo: string; fechaLimite: Date; materiaId: string | null }[] = [];
  const eventosAceptados: { titulo: string; inicio: Date }[] = [];
  const clasesAceptadas = new Set<string>();
  const items: ItemImportado[] = [];

  candidatos.forEach((c, i) => {
    const lectura = ia.get(c.n);
    const { propuesta, detectada, siEsClase } = materias[i];
    const materiaId = materiaIdDe(propuesta);

    // Qué es al final: la regla manda; la IA solo completa lo que no tenía pista
    let clase = c.clase;
    let tipo = c.tipo;
    let tipoSeguro = c.clase !== 'tarea' || c.pista === 'palabra';
    let origen: 'regla' | 'ia' = 'regla';
    if (c.clase === 'evento' && c.pista === 'duda' && lectura?.clase === 'tarea' && lectura.tipo) {
      clase = 'tarea'; tipo = lectura.tipo; tipoSeguro = false; origen = 'ia';
    }
    const academico = c.academico ?? lectura?.academico ?? (materiaId ? true : null);
    if (c.academico === null && lectura) origen = 'ia';

    const grupo: Grupo = clase === 'evento_fijo' ? 'horario' : clase === 'tarea' ? 'actividades'
      : academico === true || materiaId ? 'eventos' : 'personales';

    const item: ItemImportado = {
      indice: i, grupo, clase, titulo: c.titulo, tipo: clase === 'tarea' ? tipo ?? 'tarea' : null, tipoSeguro,
      inicio: c.inicio?.toISOString() ?? null, fin: clase === 'evento' ? c.fin?.toISOString() ?? null : null,
      horaDefinida: c.horaDefinida,
      duracionMin: clase === 'tarea' && (tipo === 'examen' || tipo === 'exposicion')
        ? c.duracionMin ?? (c.fin && c.inicio && c.horaDefinida ? Math.round((c.fin.getTime() - c.inicio.getTime()) / MIN) || null : null)
        : null,
      diasSemana: c.diasSemana, hora: c.hora, horaFin: c.horaFin,
      vigencia: clase === 'evento_fijo' && c.vigenciaDesde
        ? { desde: c.vigenciaDesde.toISOString(), hasta: (c.vigenciaHasta ?? ctx.periodo?.fin ?? null)?.toISOString() ?? null }
        : null,
      ubicacion: c.ubicacion, descripcion: c.descripcion,
      materiaPropuesta: propuesta, materiaSiEsClase: siEsClase,
      estado: 'nuevo', detalle: null, choques: [], incluir: grupo !== 'personales', origen,
      interno: { uid: c.uid, uidPorDia: c.uidPorDia, materiaDetectada: detectada, referencia: null, clases: [], diasNuevos: [] },
    };
    const marcar = (estado: Estado, detalle: string | null, incluir: boolean) => {
      item.estado = estado; item.detalle = detalle; item.incluir = incluir;
    };

    // ───────── Actividad (tarea) ─────────
    if (clase === 'tarea' && c.inicio) {
      const porUid = c.uid ? ctx.tareas.find((t) => t.uidExterno === c.uid) : undefined;
      if (porUid) {
        item.interno.referencia = { modelo: 'tarea', id: porUid.id };
        if (porUid.eliminadoEn) {
          marcar('borrado', 'La borraste de Orbit', false);
        } else {
          const cambios: string[] = [];
          if (Math.abs(porUid.fechaLimite.getTime() - c.inicio.getTime()) >= MIN || porUid.horaDefinida !== c.horaDefinida) {
            cambios.push(`la fecha: ${cuando(porUid.fechaLimite, porUid.horaDefinida)} → ${cuando(c.inicio, c.horaDefinida)}`);
          }
          if (!mismoTitulo(porUid.titulo, c.titulo)) cambios.push(`el nombre: «${porUid.titulo}» → «${c.titulo}»`);
          if (cambios.length) marcar('actualiza', `Cambió ${cambios.join(' y ')}`, true);
          else marcar('ya_esta', 'Ya está en Orbit', false);
        }
      } else {
        const nueva = { titulo: c.titulo, fechaLimite: c.inicio, materiaId, materiaNombre: propuesta.accion === 'vincular' ? propuesta.nombre : null };
        const enArchivoDup = compararConCandidatos(nueva, tareasAceptadas);
        const dup = compararConCandidatos(nueva, tareasVivas);
        if (enArchivoDup.estado === 'seguro') {
          marcar('ya_esta', 'Repetida en el archivo', false);
        } else if (dup.estado === 'seguro') {
          item.interno.referencia = { modelo: 'tarea', id: dup.tarea.id };
          marcar('ya_esta', `Ya está en Orbit: «${dup.tarea.titulo}»`, false);
        } else if (dup.estado === 'probable') {
          item.interno.referencia = { modelo: 'tarea', id: dup.tarea.id };
          marcar('parecido', preguntaDuplicado(dup.tarea, zona), true);
        } else {
          tareasAceptadas.push(nueva);
        }
      }
    }

    // ───────── Evento ─────────
    if (clase === 'evento' && c.inicio) {
      const porUid = c.uid ? ctx.eventos.find((e) => e.uidExterno === c.uid) : undefined;
      const fin = c.fin;
      if (porUid) {
        item.interno.referencia = { modelo: 'evento', id: porUid.id };
        if (porUid.eliminadoEn) {
          marcar('borrado', 'Lo borraste de Orbit', false);
        } else {
          const cambios: string[] = [];
          if (Math.abs(porUid.inicio.getTime() - c.inicio.getTime()) >= MIN
            || Math.abs((porUid.fin?.getTime() ?? 0) - (fin?.getTime() ?? 0)) >= MIN) {
            cambios.push(`la hora: ${cuando(porUid.inicio, true)} → ${cuando(c.inicio, c.horaDefinida)}`);
          }
          if (!mismoTitulo(porUid.titulo, c.titulo)) cambios.push(`el nombre: «${porUid.titulo}» → «${c.titulo}»`);
          if (cambios.length) marcar('actualiza', `Cambió ${cambios.join(' y ')}`, item.incluir);
          else marcar('ya_esta', 'Ya está en Orbit', false);
        }
      } else {
        const mismo = eventosVivos.find((e) => mismoTitulo(e.titulo, c.titulo) && Math.abs(e.inicio.getTime() - c.inicio!.getTime()) <= HORA);
        const repetido = eventosAceptados.some((e) => mismoTitulo(e.titulo, c.titulo) && Math.abs(e.inicio.getTime() - c.inicio!.getTime()) <= HORA);
        // ¿Es una sesión de una clase que ya está en el horario? ("Clase virtual – Ing Datos" el lunes a la hora de la clase)
        let suClase: ClaseOrbit | undefined;
        if (c.horaDefinida && fin && fin.getTime() - c.inicio.getTime() <= 8 * HORA) {
          const a = partesEnZona(c.inicio, zona), b = partesEnZona(fin, zona);
          const aMin = (h: string) => +h.slice(0, 2) * 60 + +h.slice(3);
          suClase = vivas.find((k) =>
            k.diaSemana === a.diaSemana && Math.abs(aMin(k.horaInicio) - aMin(a.hhmm)) <= 15 && Math.abs(aMin(k.horaFin) - aMin(b.hhmm)) <= 15
            && (!k.vigenteDesde || k.vigenteDesde <= c.inicio!)
            && ((materiaId !== null && k.materiaId === materiaId) || /\bclase/i.test(c.titulo)));
        }
        if (repetido) marcar('ya_esta', 'Repetido en el archivo', false);
        else if (mismo) { item.interno.referencia = { modelo: 'evento', id: mismo.id }; marcar('ya_esta', 'Ya está en Orbit', false); }
        else if (suClase) marcar('ya_esta', `Es tu clase de ${suClase.titulo}`, false);
        else {
          eventosAceptados.push({ titulo: c.titulo, inicio: c.inicio });
          // Un evento de varios días (vacaciones, una feria) no ocupa todas esas horas: no se buscan choques
          if (!fin || fin.getTime() - c.inicio.getTime() <= 24 * HORA) {
            item.choques = choquesDeEvento(c.inicio, fin, zona, vivas, eventosVivos);
          }
        }
      }
    }

    // ───────── Clase fija ─────────
    if (clase === 'evento_fijo' && c.hora && c.horaFin) {
      const refs: ReferenciaClase[] = [];
      const nuevos: number[] = [];
      for (const dia of c.diasSemana) {
        const uid = c.uidPorDia[dia];
        const porUid = uid ? ctx.clases.find((k) => k.uidExterno === uid) : undefined;
        if (porUid) {
          const antes = `${porUid.horaInicio}–${porUid.horaFin}`;
          if (porUid.eliminadoEn) refs.push({ id: porUid.id, dia, accion: 'borrado', antes });
          else refs.push({ id: porUid.id, dia, accion: porUid.horaInicio === c.hora && porUid.horaFin === c.horaFin ? 'ya' : 'cambia', antes });
          continue;
        }
        const igual = vivas.find((k) => esMismaClase(k, dia, c.hora!, c.horaFin!, c.titulo, materiaId)
          || (materiaId !== null && k.materiaId === materiaId && k.diaSemana === dia && k.horaInicio === c.hora && k.horaFin === c.horaFin));
        if (igual) { refs.push({ id: igual.id, dia, accion: 'ya', antes: `${igual.horaInicio}–${igual.horaFin}` }); continue; }
        // Otra clase de la universidad exactamente a la misma hora: es la misma con otro nombre ("Ing Datos")
        const mismaFranja = academico !== false && !materiaId
          ? vivas.find((k) => k.diaSemana === dia && k.horaInicio === c.hora && k.horaFin === c.horaFin && k.materiaId) : undefined;
        if (mismaFranja) {
          refs.push({ id: mismaFranja.id, dia, accion: 'ya', antes: `${mismaFranja.horaInicio}–${mismaFranja.horaFin}` });
          const m = ctx.materias.find((x) => x.id === mismaFranja.materiaId);
          if (m && item.materiaPropuesta.accion !== 'vincular') {
            item.materiaPropuesta = { accion: 'vincular', materiaId: m.id, nombre: m.nombre, seguro: false, alternativas: [] };
            item.materiaSiEsClase = null;
          }
          continue;
        }
        // Misma materia, mismo día, otra hora, y el archivo no trae esa otra hora → cambió el horario
        const otra = materiaId ? vivas.find((k) => k.materiaId === materiaId && k.diaSemana === dia
          && !enArchivo.has(`${materiaId}|${dia}|${k.horaInicio}|${k.horaFin}`)
          && !refs.some((r) => r.id === k.id)) : undefined;
        if (otra) { refs.push({ id: otra.id, dia, accion: 'cambia', antes: `${otra.horaInicio}–${otra.horaFin}` }); continue; }
        nuevos.push(dia);
      }
      // Repetida dentro del archivo (Google y Outlook juntos en un .zip)
      const clave = (d: number) => `${claveMateria(propuesta, c.titulo)}|${d}|${c.hora}|${c.horaFin}`;
      const yaEnArchivo = nuevos.filter((d) => clasesAceptadas.has(clave(d)));
      const nuevosReales = nuevos.filter((d) => !clasesAceptadas.has(clave(d)));
      nuevosReales.forEach((d) => clasesAceptadas.add(clave(d)));
      item.interno.clases = refs;
      item.interno.diasNuevos = nuevosReales;

      const cambian = refs.filter((r) => r.accion === 'cambia');
      const dias = (ds: number[]) => ds.map(nombreDia).join(' y ');
      if (cambian.length) {
        const de = [...new Set(cambian.map((r) => r.antes))].join(', ');
        marcar('horario_cambio', `Tu horario de ${propuesta.accion === 'vincular' ? propuesta.nombre : c.titulo} cambió: `
          + `${dias(cambian.map((r) => r.dia))} ${de} → ${c.hora}–${c.horaFin}. ¿Lo actualizo?`, false);
      } else if (nuevosReales.length === 0) {
        const borradas = refs.filter((r) => r.accion === 'borrado');
        if (borradas.length && borradas.length === refs.length) marcar('borrado', 'La borraste de Orbit', false);
        else marcar('ya_esta', yaEnArchivo.length && !refs.length ? 'Repetida en el archivo' : 'Ya está en tu horario', false);
      } else if (refs.some((r) => r.accion === 'ya')) {
        item.detalle = `Ya tienes los ${dias(refs.filter((r) => r.accion === 'ya').map((r) => r.dia))}; se agregan los ${dias(nuevosReales)}`;
      }
      if (nuevosReales.length) {
        item.choques = revisarClase(nuevosReales, c.hora, c.horaFin, c.titulo, materiaId, vivas.filter((k) => !refs.some((r) => r.id === k.id)), ahora).choques;
      }
    }

    items.push(item);
  });
  return items;
}

/** El ítem tal como lo ve el front (sin lo interno). */
export function paraElFront(item: ItemImportado): Omit<ItemImportado, 'interno'> {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { interno, ...resto } = item;
  return resto;
}

export type Resumen = Record<Grupo, number> & { yaEstan: number; cambios: number };

export function resumir(items: ItemImportado[]): Resumen {
  const r: Resumen = { horario: 0, actividades: 0, eventos: 0, personales: 0, yaEstan: 0, cambios: 0 };
  for (const i of items) {
    if (i.estado === 'ya_esta' || i.estado === 'borrado') { r.yaEstan++; continue; }
    if (i.estado === 'actualiza' || i.estado === 'horario_cambio') r.cambios++;
    r[i.grupo]++;
  }
  return r;
}
