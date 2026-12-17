/**
 * Confirmación de correo y mensajes de Supabase Auth en español (D31). Código puro: scripts/probar-inicio.ts.
 */
import type { EmailOtpType } from '@supabase/supabase-js';

/** Tipos de enlace que acepta /api/auth/confirmar (plantilla con token_hash: funciona en cualquier dispositivo). */
const TIPOS: EmailOtpType[] = ['email', 'signup', 'email_change'];
export const tipoConfirmacion = (v: string | null): EmailOtpType | null => (TIPOS.includes(v as EmailOtpType) ? (v as EmailOtpType) : null);

export const esCorreo = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);

/** Mensaje claro para el usuario a partir del error de Supabase (código si viene; si no, el texto en inglés). */
export function mensajeAuth(e: { code?: string | null; message?: string | null } | null | undefined): string {
  const code = e?.code ?? '';
  const msg = (e?.message ?? '').toLowerCase();
  if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) return 'Confirma tu correo para entrar. Revisa tu bandeja (y spam).';
  if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) return 'Correo o contraseña incorrectos.';
  if (code === 'user_already_exists' || msg.includes('already registered')) return 'Ese correo ya está registrado. Inicia sesión.';
  if (code === 'weak_password' || msg.includes('password should be')) return 'La contraseña debe tener al menos 6 caracteres.';
  if (code === 'over_email_send_rate_limit' || msg.includes('rate limit') || msg.includes('only request this after')) {
    return 'Espera un minuto antes de pedir otro correo.';
  }
  // Antes que "correo inválido": el enlace vencido dice "Email link is invalid or has expired"
  if (code === 'otp_expired' || msg.includes('expired')) return 'El enlace venció o ya se usó. Inicia sesión o pide otro correo.';
  if (code === 'email_address_invalid' || (msg.includes('email address') && msg.includes('invalid'))) {
    return 'Revisa que el correo esté bien escrito.';
  }
  if (code === 'email_address_not_authorized' || msg.includes('not authorized')) {
    return 'No pudimos enviar el correo de confirmación. Intenta más tarde.';
  }
  if (code === 'signup_disabled') return 'El registro está cerrado por ahora.';
  return 'Algo salió mal. Intenta de nuevo.';
}

/** Origen público para los enlaces de los correos: el dominio de producción en Vercel; en local, el del pedido. */
export function origenParaCorreos(host: string | null, proto: string | null): string {
  const prod = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (prod) return `https://${prod}`;
  return `${proto ?? 'http'}://${host ?? 'localhost:3000'}`;
}
