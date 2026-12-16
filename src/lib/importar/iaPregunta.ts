/**
 * Pregunta y respuesta de la IA al importar (código puro: scripts/probar-importar.ts). La llamada está en ./ia.ts.
 * La IA solo para lo que las reglas no pueden saber (D27), en UNA llamada:
 * - si un evento es de la universidad o personal ("Lab 3 BD" vs "Cena con Ana"),
 * - si un evento suelto sin pistas es algo que se rinde o entrega (tarea) y de qué tipo,
 * - a cuál de SUS materias corresponde ("Ing Datos" → Ingeniería de Datos).
 * Le llegan solo títulos y categorías (sin descripciones, lugares ni invitados), y nunca decide duplicados.
 * Lo que devuelve se valida: una materia que no es del usuario se descarta.
 */
import { quitarDatosPersonales } from '@/lib/privacidad';
import { normalizarNombre, type MateriaUsuario } from '@/lib/borrador/enriquecer';
import type { Candidato, TipoTarea } from './clasificar';
import type { LecturaIA } from './vista';

export const CONFIG_IA_IMPORTAR = { maxEventos: 120, esperaMs: 15_000 };
const TIPOS: TipoTarea[] = ['examen', 'tarea', 'entrega', 'proyecto', 'exposicion'];

export type Consulta = { i: number; titulo: string; categoria: string | null; cuando: string };

export function consultaDe(c: Candidato): Consulta {
  const dura = c.inicio && c.fin ? Math.round((c.fin.getTime() - c.inicio.getTime()) / 60_000) : 0;
  const cuando = c.clase === 'evento_fijo' ? 'cada semana'
    : c.todoElDia ? 'una vez, todo el día'
    : dura > 0 ? `una vez, ${dura >= 60 ? `${Math.round(dura / 6) / 10} h` : `${dura} min`}` : 'una vez, sin duración';
  return {
    i: c.n,
    titulo: quitarDatosPersonales(c.titulo).slice(0, 120),
    categoria: c.categoria ? quitarDatosPersonales(c.categoria).slice(0, 80) : null,
    cuando,
  };
}

export function promptClasificar(consultas: Consulta[], materias: string[]): string {
  return `Eres parte de Orbit, una app de estudio. Te paso eventos del calendario de un estudiante universitario de Bolivia.
Para cada evento responde:
- "academico": true si tiene que ver con la universidad (clases, laboratorios, exámenes, entregas, tutorías, reuniones de grupo, ferias o charlas académicas); false si es personal (gimnasio, deporte, trabajo, médico, cumpleaños, familia, viajes, ocio).
- "clase": solo si el evento es "una vez": "tarea" si es algo que el estudiante rinde o entrega (examen, parcial, quiz, control, defensa, exposición, entrega, informe, proyecto); "evento" si es algo a lo que solo asiste. Si es "cada semana", null.
- "tipo": si "clase" es "tarea": "examen" | "exposicion" | "entrega" | "tarea" | "proyecto". Si no, null.
- "materia": si el evento es de una de las materias de la lista, su nombre EXACTO como está en la lista. Reconoce abreviaturas y siglas ("Ing Datos" = "Ingeniería de Datos", "BD" = "Base de Datos", "IO" = "Investigación Operativa"). Si no es de ninguna o no estás seguro, null. Nunca inventes una materia.
Materias del estudiante: ${JSON.stringify(materias)}
Devuelve SOLO un JSON: { "eventos": [ { "i": number, "academico": boolean, "clase": "tarea" | "evento" | null, "tipo": string | null, "materia": string | null } ] }

Eventos:
${JSON.stringify(consultas)}`;
}

/** Valida la respuesta: índices que se mandaron, valores permitidos y materias que existen. */
export function leerRespuesta(crudo: unknown, enviados: Set<number>, materias: MateriaUsuario[]): Map<number, LecturaIA> {
  const r = new Map<number, LecturaIA>();
  const lista = (crudo as { eventos?: unknown })?.eventos;
  if (!Array.isArray(lista)) return r;
  for (const x of lista as Record<string, unknown>[]) {
    const i = x?.i;
    if (typeof i !== 'number' || !enviados.has(i) || r.has(i)) continue;
    if (typeof x.academico !== 'boolean') continue;
    const clase = x.clase === 'tarea' || x.clase === 'evento' ? x.clase : null;
    const tipo = clase === 'tarea' && TIPOS.includes(x.tipo as TipoTarea) ? (x.tipo as TipoTarea) : null;
    let materiaId: string | null = null;
    if (typeof x.materia === 'string' && x.materia.trim()) {
      const buscada = normalizarNombre(x.materia);
      materiaId = materias.find((m) => normalizarNombre(m.nombre) === buscada)?.id ?? null;
    }
    r.set(i, { academico: x.academico, clase: clase === 'tarea' && !tipo ? null : clase, tipo, materiaId });
  }
  return r;
}
