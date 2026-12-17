/**
 * Orbit para profesionales (D30): la misma app, con otras palabras y algunas funciones de más.
 * El modo NO cambia los datos (una "materia" sigue siendo una materia en la base): cambia cómo se nombra
 * y qué funciones se muestran. Código puro: scripts/probar-inicio.ts.
 */
export type Modo = 'estudiante' | 'profesional';
export const MODOS: Modo[] = ['estudiante', 'profesional'];

export const esModo = (v: unknown): v is Modo => v === 'estudiante' || v === 'profesional';

/** Lee lo guardado (cualquier valor raro = estudiante). */
export const leerModo = (v: unknown): Modo => (esModo(v) ? v : 'estudiante');

/**
 * Palabras de la app según el modo. El front las usa en vez de escribirlas a mano, y el back en sus mensajes.
 * Revisión de las palabras: docs/vocabulario-profesional.md. Decisiones (17/12): Materia → Proyecto, y por eso el TIPO
 * de actividad "proyecto" se llama "Trabajo largo" (no hay dos "Proyecto"); Examen → "Fecha importante" (tiene hora y
 * duración: es una cita, no un vencimiento); Horario de clases → "Horario de trabajo".
 */
export const VOCABULARIO = {
  estudiante: {
    materia: 'Materia', materias: 'Materias',
    clase: 'Clase', clases: 'Clases',
    horario: 'Horario de clases',
    tarea: 'Tarea', tareas: 'Tareas',
    examen: 'Examen', examenes: 'Exámenes',
    bloque: 'Bloque de estudio', bloques: 'Bloques de estudio',
    /** Nombre de cada tipo de actividad (tareas.tipo) */
    tipos: { examen: 'Examen', tarea: 'Tarea', entrega: 'Entrega', proyecto: 'Proyecto', exposicion: 'Exposición' },
    estudiar: 'Estudiar',
    aula: 'Aula',
    periodo: 'Semestre',
    vistaPeriodo: 'Tu semestre a la vista',
  },
  profesional: {
    materia: 'Proyecto', materias: 'Proyectos',
    clase: 'Compromiso fijo', clases: 'Compromisos fijos',
    horario: 'Horario de trabajo',
    tarea: 'Pendiente', tareas: 'Pendientes',
    examen: 'Fecha importante', examenes: 'Fechas importantes',
    bloque: 'Bloque de enfoque', bloques: 'Bloques de enfoque',
    tipos: { examen: 'Fecha importante', tarea: 'Pendiente', entrega: 'Entrega', proyecto: 'Trabajo largo', exposicion: 'Presentación' },
    estudiar: 'Avanzar',
    aula: 'Lugar',
    periodo: 'Período',
    vistaPeriodo: 'Tus próximas semanas',
  },
} as const satisfies Record<Modo, Record<string, string | Record<string, string>>>;

export type Vocabulario = (typeof VOCABULARIO)[Modo];

/** Funciones que se muestran según el modo (el back las atiende en los dos; esto solo decide qué se ve). */
export function funcionesDe(modo: Modo) {
  return {
    plazosHabiles: modo === 'profesional',  // "vence en 10 días hábiles" → fecha (GET /api/plazos/habiles)
    horasPorMateria: true,                  // horas de la semana por materia o proyecto (GET /api/horas)
    exportarHoras: modo === 'profesional',  // CSV de horas (GET /api/horas?formato=csv)
    resumenSemana: true,                    // "Tu semana" con sugerencias (GET /api/resumen/semana)
  };
}
