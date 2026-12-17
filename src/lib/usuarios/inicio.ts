/**
 * Preguntas iniciales (D29): al crear la cuenta, unas preguntas con botones (nunca texto libre, D23).
 * Cada respuesta cambia algo real: el modo recomendado (D30), "Mi ritmo" (horario, tope, días libres y energía),
 * los avisos y el primer paso que se le sugiere. Si una pregunta no cambia nada, no va.
 * Código puro (sin base de datos): scripts/probar-inicio.ts.
 */
import { ENERGIA_NORMAL, MOMENTOS, aMinutos, normalizarRitmo, type Momento, type Ritmo } from './ritmo';
import { VOCABULARIO, type Modo } from './modo';
import type { PreferenciasAvisos } from '@/lib/avisos/preferencias';

export type Dedicacion = 'estudio' | 'trabajo' | 'ambos';
export type Area = 'derecho' | 'salud' | 'ingenieria' | 'negocios' | 'educacion' | 'otra';
export type Dificultad = 'entregas' | 'empezar' | 'organizar' | 'olvidar';
export type MomentoONoSe = Momento | 'no_se';

/** Lo que respondió. Solo `dedicacion` es obligatoria: una pregunta saltada no cambia nada. */
export type Respuestas = {
  dedicacion: Dedicacion;
  area?: Area | null;          // solo si trabaja
  rindeMejor?: MomentoONoSe;
  cuestaMas?: MomentoONoSe;
  desde?: string;              // "HH:MM" (van juntos)
  hasta?: string;
  horasDia?: number;           // tope de concentración por día
  diasLibres?: number[];       // 1 = lunes … 7 = domingo
  dificultades?: Dificultad[];
};

const DEDICACIONES: Dedicacion[] = ['estudio', 'trabajo', 'ambos'];
const AREAS: Area[] = ['derecho', 'salud', 'ingenieria', 'negocios', 'educacion', 'otra'];
const DIFICULTADES: Dificultad[] = ['entregas', 'empezar', 'organizar', 'olvidar'];
const MOMENTOS_O_NO_SE: MomentoONoSe[] = [...MOMENTOS, 'no_se'];
export const HORAS_DIA = [2, 3, 4, 6];

const OPCIONES_MOMENTO = [
  { valor: 'manana', texto: 'En la mañana' },
  { valor: 'mediodia', texto: 'Al mediodía' },
  { valor: 'tarde', texto: 'En la tarde' },
  { valor: 'noche', texto: 'En la noche' },
  { valor: 'no_se', texto: 'Todavía no sé' },
];

export type Pregunta = {
  id: 'dedicacion' | 'area' | 'rindeMejor' | 'cuestaMas' | 'horario' | 'horasDia' | 'diasLibres' | 'dificultades';
  texto: string;
  ayuda: string | null;
  /** una = un botón · varias = varios botones · rango_horas = { desde, hasta } · dias = chips L M X J V S D */
  tipo: 'una' | 'varias' | 'rango_horas' | 'dias';
  opciones: { valor: string | number; texto: string; corto?: string }[];
  obligatoria: boolean;
  /** Solo se muestra si la respuesta de `dedicacion` está en esta lista */
  soloSi: Dedicacion[] | null;
  porDefecto: unknown;
};

/** Todas las preguntas que Orbit sabe interpretar (la validación las sigue aceptando). */
const TODAS: Pregunta[] = [
  {
    id: 'dedicacion', texto: '¿A qué te dedicas?', ayuda: 'Así Orbit usa las palabras y funciones que te sirven.',
    tipo: 'una', obligatoria: true, soloSi: null, porDefecto: null,
    opciones: [
      { valor: 'estudio', texto: 'Estudio' },
      { valor: 'trabajo', texto: 'Trabajo' },
      { valor: 'ambos', texto: 'Estudio y trabajo' },
    ],
  },
  {
    id: 'area', texto: '¿En qué área trabajas?', ayuda: null,
    tipo: 'una', obligatoria: false, soloSi: ['trabajo', 'ambos'], porDefecto: null,
    opciones: [
      { valor: 'derecho', texto: 'Derecho' },
      { valor: 'salud', texto: 'Salud' },
      { valor: 'ingenieria', texto: 'Ingeniería y tecnología' },
      { valor: 'negocios', texto: 'Negocios y finanzas' },
      { valor: 'educacion', texto: 'Educación' },
      { valor: 'otra', texto: 'Otra' },
    ],
  },
  {
    id: 'rindeMejor', texto: '¿En qué momento del día rindes mejor?', ayuda: 'Ahí te propondré lo más pesado.',
    tipo: 'una', obligatoria: false, soloSi: null, porDefecto: null, opciones: OPCIONES_MOMENTO,
  },
  {
    id: 'cuestaMas', texto: '¿Y cuándo te cuesta más concentrarte?', ayuda: 'Ahí evitaré lo difícil.',
    tipo: 'una', obligatoria: false, soloSi: null, porDefecto: null, opciones: OPCIONES_MOMENTO,
  },
  {
    id: 'horario', texto: '¿Entre qué horas puedes avanzar en tus cosas?', ayuda: 'Fuera de este horario no te propondré nada.',
    tipo: 'rango_horas', obligatoria: false, soloSi: null, porDefecto: { desde: '07:00', hasta: '22:30' }, opciones: [],
  },
  {
    id: 'horasDia', texto: '¿Cuántas horas de concentración quieres como máximo al día?', ayuda: null,
    tipo: 'una', obligatoria: false, soloSi: null, porDefecto: 4,
    opciones: HORAS_DIA.map((h) => ({ valor: h, texto: `${h} h` })),
  },
  {
    id: 'diasLibres', texto: '¿Qué días prefieres descansar?', ayuda: 'Puedes no marcar ninguno.',
    tipo: 'dias', obligatoria: false, soloSi: null, porDefecto: [],
    opciones: [
      { valor: 1, texto: 'Lunes', corto: 'L' }, { valor: 2, texto: 'Martes', corto: 'M' },
      { valor: 3, texto: 'Miércoles', corto: 'X' }, { valor: 4, texto: 'Jueves', corto: 'J' },
      { valor: 5, texto: 'Viernes', corto: 'V' }, { valor: 6, texto: 'Sábado', corto: 'S' },
      { valor: 7, texto: 'Domingo', corto: 'D' },
    ],
  },
  {
    id: 'dificultades', texto: '¿Qué te cuesta más al organizarte?', ayuda: 'Puedes elegir varias.',
    tipo: 'varias', obligatoria: false, soloSi: null, porDefecto: [],
    opciones: [
      { valor: 'entregas', texto: 'Llegar a tiempo con lo que vence' },
      { valor: 'empezar', texto: 'Empezar las cosas' },
      { valor: 'organizar', texto: 'Organizar mi semana' },
      { valor: 'olvidar', texto: 'Me olvido de clases o reuniones' },
    ],
  },
];

/**
 * Las que se muestran, en orden (el front las dibuja tal cual, una por pantalla). Solo 3: cada una cambia algo que el
 * usuario ve en su primer día (vocabulario, dónde va lo pesado y el horario). El resto se pregunta después, en contexto.
 */
export const PREGUNTAS: Pregunta[] = (['dedicacion', 'rindeMejor', 'horario'] as const)
  .map((id) => TODAS.find((p) => p.id === id)!);

type Resultado<T> = { ok: true; valor: T } | { ok: false; error: string };
const esHora = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** Valida lo que manda el front. Lo que no viene (o viene null) es una pregunta saltada. */
export function validarRespuestas(v: unknown): Resultado<Respuestas> {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, error: 'respuestas debe ser un objeto' };
  const x = v as Record<string, unknown>;
  const hay = (k: string) => x[k] !== undefined && x[k] !== null;

  if (!DEDICACIONES.includes(x.dedicacion as Dedicacion)) return { ok: false, error: 'dedicacion: estudio, trabajo o ambos' };
  const r: Respuestas = { dedicacion: x.dedicacion as Dedicacion };

  if (hay('area') && r.dedicacion !== 'estudio') {
    if (!AREAS.includes(x.area as Area)) return { ok: false, error: `area: ${AREAS.join(', ')}` };
    r.area = x.area as Area;
  }
  for (const k of ['rindeMejor', 'cuestaMas'] as const) {
    if (!hay(k)) continue;
    if (!MOMENTOS_O_NO_SE.includes(x[k] as MomentoONoSe)) return { ok: false, error: `${k}: manana, mediodia, tarde, noche o no_se` };
    r[k] = x[k] as MomentoONoSe;
  }
  if (r.rindeMejor && r.rindeMejor !== 'no_se' && r.rindeMejor === r.cuestaMas) {
    return { ok: false, error: 'Elige momentos distintos para cuándo rindes mejor y cuándo te cuesta más' };
  }
  if (hay('desde') || hay('hasta')) {
    if (!esHora(x.desde) || !esHora(x.hasta)) return { ok: false, error: 'desde y hasta van juntos, en HH:MM' };
    if (aMinutos(x.hasta) - aMinutos(x.desde) < 120) return { ok: false, error: 'Deja al menos 2 h entre "desde" y "hasta"' };
    r.desde = x.desde;
    r.hasta = x.hasta;
  }
  if (hay('horasDia')) {
    const h = Number(x.horasDia);
    if (!Number.isFinite(h) || h < 1 || h > 8) return { ok: false, error: 'horasDia: de 1 a 8 horas' };
    r.horasDia = Math.round(h * 2) / 2;
  }
  if (hay('diasLibres')) {
    const d = x.diasLibres;
    if (!Array.isArray(d) || !d.every((n) => Number.isInteger(n) && n >= 1 && n <= 7)) {
      return { ok: false, error: 'diasLibres: lista de días 1 (lunes) a 7 (domingo)' };
    }
    r.diasLibres = [...new Set(d as number[])].sort((a, b) => a - b);
    if (r.diasLibres.length === 7) return { ok: false, error: 'Deja al menos un día para avanzar' };
  }
  if (hay('dificultades')) {
    const d = x.dificultades;
    if (!Array.isArray(d) || !d.every((n) => DIFICULTADES.includes(n as Dificultad))) {
      return { ok: false, error: `dificultades: lista con ${DIFICULTADES.join(', ')}` };
    }
    r.dificultades = DIFICULTADES.filter((k) => d.includes(k)); // sin repetidas y en orden fijo
  }
  return { ok: true, valor: r };
}

export type Recomendacion = { modo: Modo; titulo: string; motivo: string; incluye: string[] };

const MOTIVO_AREA: Partial<Record<Area, string>> = {
  derecho: 'Cuenta tus plazos en días hábiles, sin fines de semana ni feriados.',
  salud: 'Pon tus turnos como compromisos fijos y protege tus horas de descanso.',
  ingenieria: 'Separa tus proyectos y mira cuántas horas le das a cada uno.',
  negocios: 'Mira cuántas horas le das a cada cliente y expórtalas.',
  educacion: 'Tus clases como compromisos fijos y tus correcciones como pendientes con plazo.',
};

/** Qué modo le conviene. Estudio y trabajo → estudiante (sus clases mandan; el trabajo entra como compromiso fijo). */
export function recomendarModo(r: Respuestas): Recomendacion {
  if (r.dedicacion === 'trabajo') {
    const extra = r.area ? MOTIVO_AREA[r.area] : undefined;
    return {
      modo: 'profesional',
      titulo: 'Te recomendamos Orbit para profesionales',
      motivo: ['Orbit ordenará tus proyectos, reuniones y plazos.', extra].filter(Boolean).join(' '),
      incluye: [
        'Proyectos, pendientes y fechas importantes en lugar de materias y exámenes',
        'Plazos en días hábiles, sin fines de semana ni feriados',
        'Horas por proyecto, para exportar',
        'Tus reuniones de Google u Outlook en el mismo calendario',
      ],
    };
  }
  return {
    modo: 'estudiante',
    titulo: 'Te recomendamos Orbit para estudiantes',
    motivo: r.dedicacion === 'ambos'
      ? 'Orbit ordenará tus clases y tareas; tu trabajo entra como compromiso fijo para que no te proponga nada encima.'
      : 'Orbit ordenará tus clases, tareas y exámenes.',
    incluye: [
      'Tu horario de clases desde el PDF o una foto',
      'Un plan de estudio para cada examen y entrega',
      'Avisos antes de cada bloque',
    ],
  };
}

const EN_MOMENTO: Record<Momento, string> = {
  manana: 'en la mañana', mediodia: 'al mediodía', tarde: 'en la tarde', noche: 'en la noche',
};
const DIAS_PLURAL = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados', 'domingos'];

const unir = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);
export const horasTexto = (h: number) => (Number.isInteger(h) ? `${h} h` : `${Math.floor(h)} h 30 min`);

export type Paso = { accion: 'subir_horario' | 'importar_calendario' | 'agregar' | 'agregar_compromiso'; texto: string };

export type Aplicacion = {
  ritmo: Ritmo;
  avisos: PreferenciasAvisos;
  recomendacion: Recomendacion;
  /** "Entendí esto": una frase por cosa que cambió (ya redactadas, el front no las recorta) */
  resumen: string[];
  /** Mostrar la burbuja de avisos al final (le cuesta llegar a tiempo u olvida cosas) */
  sugerirAvisos: boolean;
  primerPaso: Paso;
  otrosPasos: Paso[];
  /** Los pasos de cada modo: si en la pantalla final elige el otro modo, el front usa los de ese modo */
  pasos: Record<Modo, { primerPaso: Paso; otrosPasos: Paso[] }>;
};

function pasosDe(modo: Modo, dedicacion: Dedicacion): { primerPaso: Paso; otrosPasos: Paso[] } {
  const profesional = modo === 'profesional';
  const primerPaso: Paso = profesional
    ? { accion: 'importar_calendario', texto: 'Trae tus reuniones de Google u Outlook' }
    : { accion: 'subir_horario', texto: 'Sube tu horario de clases (PDF o foto)' };
  const otrosPasos: Paso[] = [
    { accion: 'agregar', texto: profesional ? 'Agrega tu primer plazo' : 'Agrega tu primera tarea o examen' },
  ];
  if (dedicacion === 'ambos') otrosPasos.push({ accion: 'agregar_compromiso', texto: 'Agrega tu horario de trabajo' });
  return { primerPaso, otrosPasos };
}

/**
 * Traduce las respuestas a cambios reales (el sistema decide, D23). La energía se arma de nuevo con estas dos
 * respuestas; lo que no respondió conserva lo que ya tenía.
 */
export function aplicarRespuestas(r: Respuestas, ritmoActual: Ritmo, avisosActual: PreferenciasAvisos): Resultado<Aplicacion> {
  const recomendacion = recomendarModo(r);
  const voc = VOCABULARIO[recomendacion.modo];
  const cambio: Record<string, unknown> = {};
  const resumen: string[] = [];

  if (r.rindeMejor !== undefined || r.cuestaMas !== undefined) {
    const energia = { ...ENERGIA_NORMAL };
    if (r.rindeMejor && r.rindeMejor !== 'no_se') {
      energia[r.rindeMejor] = 'alta';
      resumen.push(`Te propondré lo más pesado ${EN_MOMENTO[r.rindeMejor]}, cuando rindes mejor.`);
    }
    if (r.cuestaMas && r.cuestaMas !== 'no_se') {
      energia[r.cuestaMas] = 'baja';
      resumen.push(`Evitaré lo difícil ${EN_MOMENTO[r.cuestaMas]}.`);
    }
    cambio.energia = energia;
    cambio.energiaPreguntada = true; // ya respondió: las preguntas de energía no se repiten
  }
  if (r.desde && r.hasta) {
    cambio.desde = r.desde;
    cambio.hasta = r.hasta;
    resumen.push(`Solo te propondré ${voc.bloques.toLowerCase()} entre las ${r.desde} y las ${r.hasta}.`);
  }
  if (r.horasDia !== undefined) {
    cambio.maxHorasDia = r.horasDia;
    resumen.push(`Como máximo ${horasTexto(r.horasDia)} de concentración por día.`);
  }
  if (r.diasLibres !== undefined) {
    cambio.diasLibres = r.diasLibres;
    if (r.diasLibres.length) {
      const dias = r.diasLibres.map((d) => DIAS_PLURAL[d - 1]);
      resumen.push(`Los ${unir(dias)} quedan libres.`);
    }
  }
  const v = normalizarRitmo(cambio, ritmoActual);
  if (!v.ok) return { ok: false, error: v.error };

  const dif = r.dificultades ?? [];
  const avisos = { ...avisosActual };
  if (dif.includes('entregas')) {
    avisos.manana = true;
    resumen.push('Con los avisos activos, te recordaré la noche anterior lo que vence al día siguiente.');
  }
  if (dif.includes('olvidar')) {
    avisos.bloques = true;
    resumen.push('Con los avisos activos, te recordaré 15 minutos antes de cada bloque.');
  }
  if (dif.includes('empezar')) {
    resumen.push(`Cada ${voc.tarea.toLowerCase()} tendrá su plan en bloques, para que sepas por dónde empezar.`);
  }
  if (dif.includes('organizar')) {
    resumen.push(`En "Semana" verás todo junto: ${voc.clases.toLowerCase()}, ${voc.examenes.toLowerCase()} y ${voc.bloques.toLowerCase()}.`);
  }

  const pasos = { estudiante: pasosDe('estudiante', r.dedicacion), profesional: pasosDe('profesional', r.dedicacion) };
  const { primerPaso, otrosPasos } = pasos[recomendacion.modo];

  return {
    ok: true,
    valor: {
      ritmo: v.ritmo, avisos, recomendacion, resumen,
      sugerirAvisos: dif.includes('entregas') || dif.includes('olvidar'),
      primerPaso, otrosPasos, pasos,
    },
  };
}

/** Lo que se guarda en usuarios.respuestas_inicio. */
export const paraGuardar = (r: Respuestas, ahora: Date) => ({ version: 1, respondidoEn: ahora.toISOString(), ...r });
