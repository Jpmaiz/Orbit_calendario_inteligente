/**
 * Enlace privado de suscripción (D26): /api/calendario/<token>.ics
 * El token es la única llave (Google y Apple no pueden iniciar sesión), por eso es largo y aleatorio,
 * y "Cambiar enlace" crea otro y anula el anterior.
 */
import { randomBytes } from 'node:crypto';

/** 24 bytes aleatorios → 32 letras (base64url). */
export const nuevoToken = () => randomBytes(24).toString('base64url');
export const tokenValido = (t: string) => /^[A-Za-z0-9_-]{32}$/.test(t);

/** Dominio fijo de producción si existe (no el de cada deploy); en local, el del pedido. */
export function origenPublico(req: Request): string {
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  return prod ? `https://${prod}` : new URL(req.url).origin;
}

export type Enlaces = {
  url: string;     // https://…/api/calendario/<token>.ics (Outlook, copiar)
  webcal: string;  // webcal://… (iPhone y Mac: abre "Suscribirse")
  google: string;  // abre Google Calendar con "Agregar calendario" ya listo
};

export function enlacesDe(token: string, origen: string): Enlaces {
  const url = `${origen}/api/calendario/${token}.ics`;
  const webcal = url.replace(/^https?:/, 'webcal:');
  return { url, webcal, google: `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(webcal)}` };
}
