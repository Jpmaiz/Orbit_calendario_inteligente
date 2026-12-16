import { avisarAgendaActualizada } from '../calendario/actualizacionAgenda';
import { leerNotasIA, type Nota } from '../ia/borradorCaptura';
import { mensajeError } from '../pwa/errorRed';

/**
 * Detalles de una clase (v2.19, D28). Dos niveles:
 * - Solo esta clase (ese día): notas del día, otra aula ese día o «No hay clase» → PUT /api/eventos/[id]/sesion.
 * - Todas las clases de ese horario: notas generales y ubicación → PATCH /api/eventos/[id].
 */
export type SesionClase = { notas: Nota[]; ubicacion: string | null; sinClase: boolean; mapa: string | null };
export type Proxima = { id: string; titulo: string; tipo: string; fechaLimite: Date; horaDefinida: boolean };
export type DatosClase = {
  clase: {
    id: string; titulo: string; horaInicio: string; horaFin: string; ubicacion: string | null; notas: Nota[];
    materia: { nombre: string; color: string } | null; mapa: string | null;
  };
  fecha: string; sesion: SesionClase | null; proximas: Proxima[];
};

const objeto = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
const texto = (v: unknown) => (typeof v === 'string' ? v : '');
const textoONulo = (v: unknown) => (typeof v === 'string' && v.trim() ? v : null);
const notas = (v: unknown) => leerNotasIA({ notas: Array.isArray(v) ? v : [] });

function sesion(v: unknown): SesionClase | null {
  if (!v || typeof v !== 'object') return null;
  const s = objeto(v);
  return { notas: notas(s.notas), ubicacion: textoONulo(s.ubicacion), sinClase: s.sinClase === true, mapa: textoONulo(s.mapa) };
}

async function pedir(url: string, init?: RequestInit): Promise<unknown> {
  let r: Response;
  try {
    r = await fetch(url, { cache: 'no-store', ...init, headers: init?.body ? { 'Content-Type': 'application/json' } : undefined });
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

/** GET /api/eventos/[id]/sesion?fecha= → la clase, lo de ese día y lo que viene de esa materia. */
export async function leerClase(claseId: string, fecha: string, signal?: AbortSignal): Promise<DatosClase> {
  const d = objeto(await pedir(`/api/eventos/${encodeURIComponent(claseId)}/sesion?fecha=${fecha}`, { signal }));
  const c = objeto(d.clase), m = c.materia ? objeto(c.materia) : null;
  return {
    clase: {
      id: texto(c.id) || claseId, titulo: texto(c.titulo) || 'Clase', horaInicio: texto(c.horaInicio), horaFin: texto(c.horaFin),
      ubicacion: textoONulo(c.ubicacion), notas: notas(c.notas),
      materia: m && texto(m.nombre) ? { nombre: texto(m.nombre), color: texto(m.color) || '#80ACC3' } : null,
      mapa: textoONulo(c.mapa),
    },
    fecha: texto(d.fecha) || fecha,
    sesion: sesion(d.sesion),
    proximas: (Array.isArray(d.proximas) ? d.proximas : []).flatMap((x): Proxima[] => {
      const p = objeto(x), f = new Date(texto(p.fechaLimite));
      return texto(p.id) && !Number.isNaN(+f)
        ? [{ id: texto(p.id), titulo: texto(p.titulo), tipo: texto(p.tipo), fechaLimite: f, horaDefinida: p.horaDefinida !== false }] : [];
    }),
  };
}

/** PUT /api/eventos/[id]/sesion { fecha, …lo que cambió } → la sesión que quedó (null = vacía). */
export async function guardarSesion(claseId: string, cambio: { fecha: string; notas?: Nota[]; ubicacion?: string | null; sinClase?: boolean }) {
  const d = objeto(await pedir(`/api/eventos/${encodeURIComponent(claseId)}/sesion`, { method: 'PUT', body: JSON.stringify(cambio) }));
  avisarAgendaActualizada();
  return sesion(d.sesion);
}

/** PATCH /api/eventos/[id] { notas } o { ubicacion } → para todas las clases de ese horario. */
export async function guardarClase(claseId: string, cambio: { notas?: Nota[]; ubicacion?: string | null }) {
  await pedir(`/api/eventos/${encodeURIComponent(claseId)}`, { method: 'PATCH', body: JSON.stringify(cambio) });
  avisarAgendaActualizada();
}

/** Lo que manda la tarjeta al abrirse: con esto la hoja ya se dibuja mientras llegan los datos. */
export type AbrirClase = {
  claseId: string; fecha: string; desde: HTMLElement | null; color: string;
  titulo: string; horaInicio: string; horaFin: string; ubicacion: string | null;
};
export const ABRIR_CLASE = 'orbit:abrir-clase';
export const abrirClase = (detalle: AbrirClase) => window.dispatchEvent(new CustomEvent<AbrirClase>(ABRIR_CLASE, { detail: detalle }));
