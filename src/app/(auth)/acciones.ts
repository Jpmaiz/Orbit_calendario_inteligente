'use server';

import { crearClienteServidor } from '@/lib/supabase/servidor';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { asegurarPerfil } from '@/lib/usuarios/perfil';
import { mensajeAuth, origenParaCorreos } from '@/lib/usuarios/auth';

const conError = (ruta: string, mensaje: string, extra = '') => `${ruta}?error=${encodeURIComponent(mensaje)}${extra}`;

export async function registrarse(formData: FormData) {
  const supabase = await crearClienteServidor();
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const nombre = String(formData.get('nombre') ?? '').trim();

  const h = await headers();
  const origen = origenParaCorreos(h.get('host'), h.get('x-forwarded-proto'));
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // El nombre queda también en Supabase: permite reconstruir el perfil si falla la base local.
    // emailRedirectTo: solo lo usa la plantilla por defecto; la de Orbit va a /api/auth/confirmar (D31)
    options: { data: { nombre }, emailRedirectTo: `${origen}/api/auth/callback` },
  });

  if (error) {
    redirect(conError('/registro', mensajeAuth(error)));
  }

  // Correo ya registrado: Supabase responde con un usuario sin identidades (para no revelar cuentas).
  // No hay que crear nada local con ese id.
  if (data.user && data.user.identities?.length === 0) {
    redirect(conError('/registro', 'Ese correo ya está registrado. Inicia sesión.'));
  }

  // Perfil local. Si falla, el registro NO se rompe: se repara solo al confirmar el correo,
  // al iniciar sesión o al entrar al dashboard (asegurarPerfil es idempotente).
  if (data.user) {
    await asegurarPerfil(data.user, nombre);
  }

  // Sin confirmación de correo en Supabase, la sesión ya viene creada: directo a la app (ahí van las preguntas iniciales)
  if (data.session) redirect('/dia');

  // correo + reenviar=1: el login muestra "Reenviar correo" (POST /api/auth/reenviar)
  redirect('/login?mensaje=' + encodeURIComponent('Te enviamos un correo para confirmar tu cuenta. Revisa también spam.')
    + '&correo=' + encodeURIComponent(email) + '&reenviar=1');
}

export async function iniciarSesion(formData: FormData) {
  const supabase = await crearClienteServidor();
  const email = String(formData.get('email') ?? '').trim();
  const password = String(formData.get('password') ?? '');

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    // Falta confirmar: el login ofrece reenviar el correo a esta dirección
    const sinConfirmar = error.code === 'email_not_confirmed' || /email not confirmed/i.test(error.message);
    redirect(conError('/login', mensajeAuth(error), sinConfirmar ? `&correo=${encodeURIComponent(email)}&reenviar=1` : ''));
  }

  // Repara la cuenta si quedó sin perfil local
  if (data.user) {
    await asegurarPerfil(data.user);
  }

  redirect('/dia');
}

export async function cerrarSesion() {
  const supabase = await crearClienteServidor();
  await supabase.auth.signOut();
  redirect('/login');
}
