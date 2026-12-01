/**
 * Valida lo que el front manda a /api/ia/confirmar.
 * El usuario pudo editar el borrador: nada de lo que llega se da por bueno.
 */
import { TIPOS_TAREA } from '@/lib/ia/extraccion';
import { normalizarNotas, type Nota } from '@/lib/borrador/notas';

export type MateriaElegida =
  | { accion: 'vincular'; materiaId: string }
  | { accion: 'crear'; nombre: string; codigo: string | null }
  | { accion: 'ninguna' };

/** "indice": posición del ítem en el borrador (= en lo que leyó la IA). Con él se recupera la estimación
 *  y el vínculo "vence con"; nunca se confía en horas que mande el front. null = front antiguo. */
type Comunes = { titulo: string; materia: MateriaElegida; materiaDetectada: string | null; indice: number | null };
/** Tarea que vence con un examen o evento que YA existe (el destino del borrador se omitió por duplicado). */
export type VenceConExistente = { clase: 'tarea' | 'evento'; id: string };

export type ItemConfirmado =
  | (Comunes & { clase: 'tarea'; tipo: string; inicio: Date; horaDefinida: boolean; descripcion: string | null; confirmarNueva: boolean;
      venceConExistente: VenceConExistente | null; notas: Nota[] | undefined;
      /** undefined = no vino (se usa lo que leyó la IA); null = no se sabe. Solo examen y exposición. */
      duracionMin: number | null | undefined })
  | (Comunes & { clase: 'evento'; inicio: Date; fin: Date | null; ubicacion: string | null; descripcion: string | null;
      notas: Nota[] | undefined })
  | (Comunes & { clase: 'evento_fijo'; diasSemana: number[]; hora: string; horaFin: string; ubicacion: string | null;
      vigencia: { desde: Date; hasta: Date } | null });

type R<T> = { ok: true; valor: T } | { ok: false; error: string };

const esHora = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const fecha = (v: unknown) => {
  if (typeof v !== 'string') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const texto = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);

export function validarMateria(v: unknown): R<MateriaElegida> {
  const m = (v ?? { accion: 'ninguna' }) as Record<string, unknown>;
  if (m.accion === 'vincular' && typeof m.materiaId === 'string' && m.materiaId) {
    return { ok: true, valor: { accion: 'vincular', materiaId: m.materiaId } };
  }
  if (m.accion === 'crear') {
    const nombre = texto(m.nombre, 100);
    if (!nombre) return { ok: false, error: 'Falta el nombre de la materia a crear' };
    return { ok: true, valor: { accion: 'crear', nombre, codigo: texto(m.codigo, 30) } };
  }
  if (m.accion === 'ninguna' || m.accion === undefined) return { ok: true, valor: { accion: 'ninguna' } };
  return { ok: false, error: 'Materia inválida' };
}

export function validarItem(v: unknown, i: number): R<ItemConfirmado> {
  const x = (v ?? {}) as Record<string, unknown>;
  const pre = `Ítem ${i + 1}: `;
  const titulo = texto(x.titulo, 200);
  if (!titulo) return { ok: false, error: pre + 'falta el título' };
  const materia = validarMateria(x.materia);
  if (!materia.ok) return { ok: false, error: pre + materia.error };
  const indice = Number.isInteger(x.indice) && (x.indice as number) >= 0 && (x.indice as number) < 50 ? (x.indice as number) : null;
  const comunes = { titulo, materia: materia.valor, materiaDetectada: texto(x.materiaDetectada, 100), indice };
  // undefined = el front no las mandó: confirmar usa las que leyó la IA
  const notas = normalizarNotas(x.notas);
  if (notas === null) return { ok: false, error: pre + 'notas inválidas: [{ categoria, texto }]' };

  if (x.clase === 'tarea') {
    if (!(TIPOS_TAREA as readonly string[]).includes(x.tipo as string)) return { ok: false, error: pre + 'tipo inválido' };
    const inicio = fecha(x.inicio);
    if (!inicio) return { ok: false, error: pre + 'falta la fecha' };
    return {
      ok: true,
      valor: {
        clase: 'tarea', ...comunes, tipo: x.tipo as string, inicio,
        horaDefinida: x.horaDefinida !== false, descripcion: texto(x.descripcion, 2000),
        confirmarNueva: x.confirmarNueva === true,
        venceConExistente: venceConExistente(x.venceConExistente),
        notas,
        duracionMin: x.duracionMin === undefined ? undefined
          : Number.isInteger(x.duracionMin) && (x.duracionMin as number) >= 1 && (x.duracionMin as number) <= 600 ? (x.duracionMin as number) : null,
      },
    };
  }

  if (x.clase === 'evento') {
    const inicio = fecha(x.inicio);
    if (!inicio) return { ok: false, error: pre + 'falta la fecha y hora de inicio' };
    const fin = x.fin == null ? null : fecha(x.fin);
    if (x.fin != null && (!fin || fin <= inicio)) return { ok: false, error: pre + 'la hora de fin debe ser posterior al inicio' };
    return {
      ok: true,
      valor: { clase: 'evento', ...comunes, inicio, fin, ubicacion: texto(x.ubicacion, 100), descripcion: texto(x.descripcion, 2000), notas },
    };
  }

  if (x.clase === 'evento_fijo') {
    const dias = Array.isArray(x.diasSemana)
      ? [...new Set(x.diasSemana.filter((d): d is number => Number.isInteger(d) && d >= 1 && d <= 7))]
      : [];
    if (dias.length === 0) return { ok: false, error: pre + 'faltan los días de la clase' };
    if (!esHora(x.hora) || !esHora(x.horaFin) || x.horaFin <= x.hora) {
      return { ok: false, error: pre + 'horario inválido (HH:mm, y el fin después del inicio)' };
    }
    const vg = (x.vigencia ?? null) as Record<string, unknown> | null;
    const desde = vg ? fecha(vg.desde) : null, hasta = vg ? fecha(vg.hasta) : null;
    if (vg && (!desde || !hasta || hasta <= desde)) return { ok: false, error: pre + 'vigencia inválida' };
    return {
      ok: true,
      valor: {
        clase: 'evento_fijo', ...comunes, diasSemana: dias, hora: x.hora, horaFin: x.horaFin,
        ubicacion: texto(x.ubicacion, 100), vigencia: desde && hasta ? { desde, hasta } : null,
      },
    };
  }

  return { ok: false, error: pre + 'clase inválida (tarea, evento o evento_fijo)' };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** { clase: 'tarea' | 'evento', id } — la pertenencia al usuario se revisa en confirmar. */
function venceConExistente(v: unknown): VenceConExistente | null {
  if (!v || typeof v !== 'object') return null;
  const r = v as Record<string, unknown>;
  if ((r.clase !== 'tarea' && r.clase !== 'evento') || typeof r.id !== 'string' || !UUID.test(r.id)) return null;
  return { clase: r.clase, id: r.id };
}
