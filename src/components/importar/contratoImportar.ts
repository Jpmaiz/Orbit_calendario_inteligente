import { avisarAgendaActualizada } from '../calendario/actualizacionAgenda';
import { mensajeError } from '../pwa/errorRed';

/**
 * Contrato de «Traer de otro calendario» (v2.18, D27). El back decide qué es cada cosa, qué está repetido y a qué materia va;
 * el front solo muestra y deja corregir con toques. Nunca se mandan usuarioId, fechas ni horas al confirmar.
 */
export type Grupo = 'horario' | 'actividades' | 'eventos' | 'personales';
export type EstadoItem = 'nuevo' | 'ya_esta' | 'actualiza' | 'parecido' | 'horario_cambio' | 'borrado';
export type TipoActividad = 'examen' | 'entrega' | 'tarea' | 'proyecto' | 'exposicion';
export type PropuestaMateria =
  | { accion: 'ninguna' }
  | { accion: 'vincular'; materiaId: string; nombre: string; seguro: boolean; alternativas: { id: string; nombre: string }[] }
  | { accion: 'crear'; nombre: string }
  | { accion: 'preguntar_nombre'; codigo: string };
/** Lo que el usuario eligió (solo se manda si cambió). */
export type MateriaElegida = { accion: 'vincular'; materiaId: string } | { accion: 'crear'; nombre: string } | { accion: 'ninguna' };

export type ItemImportar = {
  indice: number; grupo: Grupo; clase: 'evento_fijo' | 'tarea' | 'evento'; titulo: string;
  tipo: TipoActividad | null; tipoSeguro: boolean;
  inicio: Date | null; fin: Date | null; horaDefinida: boolean;
  diasSemana: number[]; hora: string | null; horaFin: string | null;
  materiaPropuesta: PropuestaMateria; materiaSiEsClase: string | null;
  estado: EstadoItem; detalle: string | null; choques: { titulo: string; cuando: string }[]; incluir: boolean;
};
export type Lectura = {
  importacionId: string; fuente: string;
  resumen: { horario: number; actividades: number; eventos: number; personales: number; yaEstan: number; cambios: number };
  ignorados: Record<string, number>;
  items: ItemImportar[]; advertencias: string[];
};
export type Resultado = { creados: { tareas: number; eventos: number; clases: number; materias: number }; actualizados: number; omitidos: number };
export type Importacion = { id: string; fecha: Date; fuente: string; estado: 'aplicada' | 'deshecha'; creados: number; actualizados: number; sePuedeDeshacer: boolean };

const objeto = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const texto = (v: unknown) => (typeof v === 'string' ? v : '');
const textoONulo = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
const numero = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const fecha = (v: unknown) => { if (typeof v !== 'string') return null; const d = new Date(v); return Number.isNaN(+d) ? null : d; };
const GRUPOS: Grupo[] = ['horario', 'actividades', 'eventos', 'personales'];
const ESTADOS: EstadoItem[] = ['nuevo', 'ya_esta', 'actualiza', 'parecido', 'horario_cambio', 'borrado'];
export const TIPOS: TipoActividad[] = ['examen', 'entrega', 'tarea', 'proyecto', 'exposicion'];

function propuesta(v: unknown): PropuestaMateria {
  const p = objeto(v);
  if (p.accion === 'vincular' && typeof p.materiaId === 'string') return {
    accion: 'vincular', materiaId: p.materiaId, nombre: texto(p.nombre), seguro: p.seguro !== false,
    alternativas: lista(p.alternativas).map((a) => ({ id: texto(objeto(a).id), nombre: texto(objeto(a).nombre) })).filter((a) => a.id),
  };
  if (p.accion === 'crear' && texto(p.nombre)) return { accion: 'crear', nombre: texto(p.nombre) };
  if (p.accion === 'preguntar_nombre') return { accion: 'preguntar_nombre', codigo: texto(p.codigo) };
  return { accion: 'ninguna' };
}

function item(v: unknown): ItemImportar | null {
  const i = objeto(v);
  if (typeof i.indice !== 'number') return null;
  const tipo = TIPOS.includes(i.tipo as TipoActividad) ? i.tipo as TipoActividad : null;
  return {
    indice: i.indice,
    grupo: GRUPOS.includes(i.grupo as Grupo) ? i.grupo as Grupo : 'eventos',
    clase: i.clase === 'evento_fijo' || i.clase === 'tarea' ? i.clase : 'evento',
    titulo: texto(i.titulo) || 'Sin título', tipo, tipoSeguro: i.tipoSeguro !== false,
    inicio: fecha(i.inicio), fin: fecha(i.fin), horaDefinida: i.horaDefinida !== false,
    diasSemana: lista(i.diasSemana).filter((d): d is number => typeof d === 'number'),
    hora: textoONulo(i.hora), horaFin: textoONulo(i.horaFin),
    materiaPropuesta: propuesta(i.materiaPropuesta), materiaSiEsClase: textoONulo(i.materiaSiEsClase),
    estado: ESTADOS.includes(i.estado as EstadoItem) ? i.estado as EstadoItem : 'nuevo',
    detalle: textoONulo(i.detalle),
    choques: lista(i.choques).map((c) => ({ titulo: texto(objeto(c).titulo), cuando: texto(objeto(c).cuando) })).filter((c) => c.titulo),
    incluir: i.incluir === true,
  };
}

async function pedir(url: string, init?: RequestInit): Promise<unknown> {
  let r: Response;
  try {
    r = await fetch(url, { cache: 'no-store', ...init });
  } catch (e) {
    throw new Error(mensajeError(e, 'No se pudo conectar.'));
  }
  const datos: unknown = await r.json().catch(() => null);
  if (!r.ok) {
    const error = objeto(datos).error;
    throw new Error(typeof error === 'string' && error.trim() ? error : 'No se pudo completar. Inténtalo de nuevo.');
  }
  return datos;
}
const json = (body: unknown): RequestInit => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

/** POST /api/importar/leer con un archivo (.ics o .zip de Google) o un enlace. No guarda nada. Tarda hasta ~15 s. */
export async function leerCalendario(entrada: { archivo: File } | { enlace: string }): Promise<Lectura> {
  let init: RequestInit;
  if ('archivo' in entrada) {
    const datos = new FormData();
    datos.append('archivo', entrada.archivo);
    init = { method: 'POST', body: datos };
  } else init = json({ enlace: entrada.enlace });
  const d = objeto(await pedir('/api/importar/leer', init));
  const r = objeto(d.resumen), ig = objeto(d.ignorados);
  return {
    importacionId: texto(d.importacionId),
    fuente: texto(objeto(d.fuente).nombre) || ('archivo' in entrada ? entrada.archivo.name : 'Tu calendario'),
    resumen: { horario: numero(r.horario), actividades: numero(r.actividades), eventos: numero(r.eventos), personales: numero(r.personales), yaEstan: numero(r.yaEstan), cambios: numero(r.cambios) },
    ignorados: Object.fromEntries(Object.entries(ig).map(([k, v]) => [k, numero(v)])),
    items: lista(d.items).map(item).filter((x): x is ItemImportar => x !== null),
    advertencias: lista(d.advertencias).map(texto).filter(Boolean),
  };
}

export type Decision = { indice: number; materia?: MateriaElegida; tipo?: TipoActividad; esLaMisma?: false };

/** POST /api/importar/confirmar: solo lo marcado y solo lo que el usuario cambió. */
export async function traer(importacionId: string, items: Decision[]): Promise<Resultado> {
  const d = objeto(await pedir('/api/importar/confirmar', json({ importacionId, items })));
  const c = objeto(d.creados);
  avisarAgendaActualizada();
  return { creados: { tareas: numero(c.tareas), eventos: numero(c.eventos), clases: numero(c.clases), materias: numero(c.materias) }, actualizados: numero(d.actualizados), omitidos: numero(d.omitidos) };
}

/** POST /api/importar/deshacer: borra lo que entró y devuelve lo cambiado (hasta 7 días). */
export async function deshacerImportacion(importacionId: string): Promise<void> {
  await pedir('/api/importar/deshacer', json({ importacionId }));
  avisarAgendaActualizada();
}

/** GET /api/importar → las últimas 5. */
export function leerImportaciones(v: unknown): Importacion[] {
  return lista(objeto(v).importaciones).map((x) => {
    const i = objeto(x);
    return {
      id: texto(i.id), fecha: fecha(i.fecha) ?? new Date(), fuente: texto(i.fuente) || 'Calendario',
      estado: i.estado === 'deshecha' ? 'deshecha' as const : 'aplicada' as const,
      // «cosas» = clases, tareas y eventos (las materias nuevas no cuentan)
      creados: typeof i.creados === 'number' ? i.creados : ['tareas', 'eventos', 'clases'].reduce((s, k) => s + numero(objeto(i.creados)[k]), 0),
      actualizados: numero(i.actualizados), sePuedeDeshacer: i.sePuedeDeshacer === true,
    };
  }).filter((i) => i.id);
}

/** Abre la hoja de importar desde cualquier lado (perfil o captura), con o sin archivo ya elegido. */
export const ABRIR_IMPORTAR = 'orbit:abrir-importar';
export const abrirImportar = (archivo?: File) => window.dispatchEvent(new CustomEvent<File | undefined>(ABRIR_IMPORTAR, { detail: archivo }));
export const esArchivoCalendario = (f: File) => /\.(ics|zip)$/i.test(f.name) || f.type === 'text/calendar';
