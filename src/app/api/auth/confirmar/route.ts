import { NextRequest, NextResponse } from 'next/server';
import { crearClienteServidor } from '@/lib/supabase/servidor';
import { asegurarPerfil } from '@/lib/usuarios/perfil';
import { mensajeAuth, tipoConfirmacion } from '@/lib/usuarios/auth';

/**
 * GET /api/auth/confirmar?token_hash=…&type=email   (D31)
 * Enlace del correo de confirmación (plantilla "Confirm signup" con token_hash). A diferencia de /api/auth/callback,
 * funciona aunque el correo se abra en otro dispositivo o navegador: no necesita nada guardado del registro.
 * Bien → crea la sesión, repara el perfil si falta y lleva a /dia (ahí el front muestra las preguntas iniciales).
 * Mal (vencido, ya usado) → /login?error=<mensaje>&reenviar=1
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const tokenHash = searchParams.get('token_hash');
  const tipo = tipoConfirmacion(searchParams.get('type'));

  if (tokenHash && tipo) {
    const supabase = await crearClienteServidor();
    const { data, error } = await supabase.auth.verifyOtp({ type: tipo, token_hash: tokenHash });
    if (!error) {
      if (data.user) await asegurarPerfil(data.user);
      return NextResponse.redirect(`${origin}/dia`);
    }
    console.error('Error al confirmar el correo:', error.code, error.message);
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(mensajeAuth(error))}&reenviar=1`);
  }
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent('El enlace no es válido. Pide otro correo.')}&reenviar=1`);
}
