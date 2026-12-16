/**
 * Detalles de una clase (D28). Código puro: scripts/probar-sesiones.ts.
 * - Notas de la clase (todas las semanas): EventoFijo.notas.
 * - Una sesión = la clase en un día concreto: notas de ese día, otra aula, o "no hay clase".
 *   "No hay clase" libera ese tiempo: el plan de estudio puede usarlo y el calendario exportado la quita (EXDATE).
 */
import { normalizarNotas, type Nota } from '@/lib/borrador/notas';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';
import type { Dia } from '@/lib/plan/huecos';

export type CambioSesion = { fecha: string; notas?: Nota[]; ubicacion?: string | null; sinClase?: boolean };
export type Sesion = { notas: Nota[]; ubicacion: string | null; sinClase: boolean };

const FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** "2026-12-01" → { y, m, d, diaSemana } (1 = lunes). null si no es una fecha real. */
export function leerFecha(texto: unknown): (Dia & { diaSemana: number }) | null {
  if (typeof texto !== 'string') return null;
  const m = texto.match(FECHA);
  if (!m) return null;
  const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  if (t.getUTCFullYear() !== +m[1] || t.getUTCMonth() !== +m[2] - 1 || t.getUTCDate() !== +m[3]) return null;
  return { y: +m[1], m: +m[2], d: +m[3], diaSemana: ((t.getUTCDay() + 6) % 7) + 1 };
}

/** ¿Hay clase ese día? Mismo día de la semana y dentro de la vigencia (semestre). */
export function hayClaseEse(
  clase: { diaSemana: number; horaInicio: string; vigenteDesde: Date | null; vigenteHasta: Date | null },
  dia: Dia & { diaSemana: number }, zona: string,
): boolean {
  if (dia.diaSemana !== clase.diaSemana) return false;
  const inicio = instanteEnZona(dia, clase.horaInicio, zona);
  const finDelDia = instanteEnZona(dia, '23:59', zona);
  if (clase.vigenteDesde && clase.vigenteDesde > finDelDia) return false;
  if (clase.vigenteHasta && clase.vigenteHasta < inicio) return false;
  return true;
}

/** PUT /api/eventos/[id]/sesion: { fecha, notas?, ubicacion?, sinClase? } (cambio parcial). */
export function validarCambioSesion(v: unknown): { ok: true; cambio: CambioSesion } | { ok: false; error: string } {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) return { ok: false, error: 'Usa { fecha, notas?, ubicacion?, sinClase? }' };
  const x = v as Record<string, unknown>;
  if (!leerFecha(x.fecha)) return { ok: false, error: 'fecha: AAAA-MM-DD' };
  const cambio: CambioSesion = { fecha: x.fecha as string };
  if (x.notas !== undefined) {
    const notas = normalizarNotas(x.notas);
    if (!notas) return { ok: false, error: 'notas: [{ categoria, texto }]' };
    cambio.notas = notas;
  }
  if (x.ubicacion !== undefined) {
    if (x.ubicacion !== null && (typeof x.ubicacion !== 'string' || x.ubicacion.length > 200)) return { ok: false, error: 'ubicacion: texto de hasta 200 letras o null' };
    cambio.ubicacion = typeof x.ubicacion === 'string' && x.ubicacion.trim() ? x.ubicacion.trim() : null;
  }
  if (x.sinClase !== undefined) {
    if (typeof x.sinClase !== 'boolean') return { ok: false, error: 'sinClase: true o false' };
    cambio.sinClase = x.sinClase;
  }
  if (cambio.notas === undefined && cambio.ubicacion === undefined && cambio.sinClase === undefined) {
    return { ok: false, error: 'No hay nada para cambiar' };
  }
  return { ok: true, cambio };
}

/** Une lo guardado con el cambio. */
export function aplicarCambio(actual: Sesion | null, c: CambioSesion): Sesion {
  return {
    notas: c.notas ?? actual?.notas ?? [],
    ubicacion: c.ubicacion !== undefined ? c.ubicacion : actual?.ubicacion ?? null,
    sinClase: c.sinClase ?? actual?.sinClase ?? false,
  };
}

/** Una sesión sin nada no se guarda (se borra la fila). */
export const sesionVacia = (s: Sesion) => s.notas.length === 0 && !s.ubicacion && !s.sinClase;

const ETIQUETA: Record<string, string> = { llevar: 'Llevar', temas: 'Temas', bibliografia: 'Bibliografía', duracion: 'Duración', otros: 'Notas' };

/** Notas como texto ("Llevar: bata, calculadora\nTemas: OSPF"), para el calendario exportado. */
export function notasATexto(notas: Nota[] | null | undefined): string | null {
  if (!notas?.length) return null;
  const grupos = new Map<string, string[]>();
  for (const n of notas) grupos.set(n.categoria, [...(grupos.get(n.categoria) ?? []), n.texto]);
  return [...grupos.entries()].map(([c, t]) => `${ETIQUETA[c] ?? 'Notas'}: ${t.join(', ')}`).join('\n');
}

/**
 * Enlace para abrir la ubicación en Google Maps (funciona en el celular y en la PC, sin clave de API).
 * Un código de aula ("LSIS/A1-11") no es un lugar del mapa: no se ofrece.
 */
export function enlaceMapa(ubicacion: string | null | undefined): string | null {
  const u = ubicacion?.trim();
  if (!u || u.length < 4) return null;
  const pareceAula = /^[A-Z0-9]{1,6}([/\-.][A-Z0-9]{1,6})*$/i.test(u.replace(/\s/g, '')) && !/[a-z]{4,}/.test(u);
  if (pareceAula) return null;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(u)}`;
}

/** Clave de una sesión para buscarla rápido: "<claseId>|2026-12-01". */
export const claveSesion = (claseId: string, fecha: string) => `${claseId}|${fecha}`;
