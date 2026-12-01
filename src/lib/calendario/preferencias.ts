/**
 * Qué incluye el calendario que Orbit exporta (D26). Se guarda en usuarios.calendario (JSON); null = todo incluido.
 * Se cambia con interruptores, nunca con texto. Código puro: scripts/probar-calendario.ts.
 */
export type PreferenciasCalendario = {
  clases: boolean;      // el horario de clases, repetido cada semana hasta fin de semestre
  actividades: boolean; // exámenes, entregas y eventos
  estudio: boolean;     // los bloques de estudio guardados
};

export const CALENDARIO_POR_DEFECTO: PreferenciasCalendario = { clases: true, actividades: true, estudio: true };
const CLAVES = ['clases', 'actividades', 'estudio'] as const;

export function leerPreferenciasCalendario(v: unknown): PreferenciasCalendario {
  const x = (v ?? {}) as Record<string, unknown>;
  const r = { ...CALENDARIO_POR_DEFECTO };
  for (const k of CLAVES) if (typeof x[k] === 'boolean') r[k] = x[k] as boolean;
  return r;
}

/** Cambio parcial ({ estudio: false }); lo que no viene se conserva. */
export function normalizarPreferenciasCalendario(
  v: unknown, actual: PreferenciasCalendario,
): { ok: true; incluye: PreferenciasCalendario } | { ok: false; error: string } {
  if (typeof v !== 'object' || v === null || Array.isArray(v)) {
    return { ok: false, error: 'Usa { clases?: true|false, actividades?: true|false, estudio?: true|false }' };
  }
  const x = v as Record<string, unknown>;
  const r = { ...actual };
  for (const k of CLAVES) {
    if (x[k] === undefined) continue;
    if (typeof x[k] !== 'boolean') return { ok: false, error: `${k}: true o false` };
    r[k] = x[k] as boolean;
  }
  return { ok: true, incluye: r };
}
