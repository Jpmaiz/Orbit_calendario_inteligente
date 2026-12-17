import { NextRequest, NextResponse } from 'next/server';
import { crearClienteServidor } from '@/lib/supabase/servidor';
import { esCorreo, mensajeAuth, origenParaCorreos } from '@/lib/usuarios/auth';

/**
 * POST /api/auth/reenviar  Body: { email }   (D31) — no necesita sesión (se usa desde el login)
 * Vuelve a enviar el correo de confirmación. Por privacidad, la respuesta es la misma exista o no la cuenta.
 * 200 { mensaje } · 400 { error } (correo mal escrito) · 429 { error } (esperar un minuto entre correos)
 */
export async function POST(req: NextRequest) {
  let body: { email?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }
  const email = typeof body?.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!esCorreo(email)) return NextResponse.json({ error: 'Revisa que el correo esté bien escrito.' }, { status: 400 });

  try {
    const supabase = await crearClienteServidor();
    const origen = origenParaCorreos(req.headers.get('host'), req.headers.get('x-forwarded-proto'));
    const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${origen}/api/auth/callback` } });
    if (error) {
      const mensaje = mensajeAuth(error);
      if (mensaje.startsWith('Espera')) return NextResponse.json({ error: mensaje }, { status: 429 });
      console.error('Error al reenviar la confirmación:', error.code, error.message);
    }
    return NextResponse.json({ mensaje: 'Si la cuenta existe y falta confirmarla, te enviamos un correo nuevo. Revisa también spam.' });
  } catch (error) {
    console.error('Error POST /api/auth/reenviar:', error);
    return NextResponse.json({ error: 'No se pudo enviar el correo. Intenta de nuevo.' }, { status: 500 });
  }
}
