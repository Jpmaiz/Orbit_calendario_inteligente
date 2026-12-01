import { mensajeError } from '../pwa/errorRed';

/** v2.17 · Ver Orbit en Google Calendar, iPhone y Outlook. El back toma al usuario de la sesión. */
export type Incluye = { clases: boolean; actividades: boolean; estudio: boolean };
export type EstadoCalendario = { activo: boolean; enlaces: { url: string; webcal: string; google: string } | null; incluye: Incluye };

const objeto = (v: unknown): Record<string, unknown> => (v && typeof v === 'object' && !Array.isArray(v) ? v as Record<string, unknown> : {});
const texto = (v: unknown) => (typeof v === 'string' ? v : '');

export function leerCalendarioEstado(v: unknown): EstadoCalendario {
  const d = objeto(v), e = d.enlaces ? objeto(d.enlaces) : null, i = objeto(d.incluye);
  const enlaces = e && texto(e.url) ? { url: texto(e.url), webcal: texto(e.webcal), google: texto(e.google) } : null;
  return { activo: d.activo === true && !!enlaces, enlaces, incluye: { clases: i.clases !== false, actividades: i.actividades !== false, estudio: i.estudio !== false } };
}

async function pedir(init: RequestInit): Promise<unknown> {
  let r: Response;
  try {
    r = await fetch('/api/calendario', { cache: 'no-store', ...init, headers: init.body ? { 'Content-Type': 'application/json' } : undefined });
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

/** POST: crea el enlace (o lo cambia: el anterior deja de funcionar). Devuelve lo mismo que GET. */
export const crearEnlace = async () => leerCalendarioEstado(await pedir({ method: 'POST' }));
/** DELETE: apaga el enlace. */
export const desconectar = async () => { await pedir({ method: 'DELETE' }); };
/** PATCH { clases?, actividades?, estudio? } */
export const cambiarIncluye = async (cambio: Partial<Incluye>) => { await pedir({ method: 'PATCH', body: JSON.stringify(cambio) }); };
