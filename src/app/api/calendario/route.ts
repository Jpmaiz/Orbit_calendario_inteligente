import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/cliente';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { leerPreferenciasCalendario, normalizarPreferenciasCalendario } from '@/lib/calendario/preferencias';
import { enlacesDe, nuevoToken, origenPublico } from '@/lib/calendario/enlace';

/**
 * Ver Orbit en Google Calendar, iPhone u Outlook (D26).
 *
 * GET    /api/calendario → { activo, enlaces: { url, webcal, google } | null, incluye: { clases, actividades, estudio } }
 * POST   /api/calendario → crea el enlace privado, o lo CAMBIA si ya había (el anterior deja de funcionar) → igual que GET
 * PATCH  /api/calendario  Body: { clases?, actividades?, estudio? } (true|false) → { incluye }
 * DELETE /api/calendario → apaga el enlace → { activo: false }
 * La copia suelta (sin suscripción) es GET /api/calendario/descargar.
 */
async function estado(usuarioId: string, req: Request) {
  const u = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { calendario: true, calendarioToken: true } });
  const token = u?.calendarioToken ?? null;
  return {
    activo: token !== null,
    enlaces: token ? enlacesDe(token, origenPublico(req)) : null,
    incluye: leerPreferenciasCalendario(u?.calendario),
  };
}

export async function GET(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    return NextResponse.json(await estado(user.id, req));
  } catch (error) {
    console.error('Error GET /api/calendario:', error);
    return NextResponse.json({ error: 'Error al leer el calendario' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    await prisma.usuario.update({ where: { id: user.id }, data: { calendarioToken: nuevoToken() } });
    return NextResponse.json(await estado(user.id, req));
  } catch (error) {
    console.error('Error POST /api/calendario:', error);
    return NextResponse.json({ error: 'Error al crear el enlace' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }
  try {
    const actual = await prisma.usuario.findUnique({ where: { id: user.id }, select: { calendario: true } });
    const v = normalizarPreferenciasCalendario(body, leerPreferenciasCalendario(actual?.calendario));
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
    await prisma.usuario.update({ where: { id: user.id }, data: { calendario: v.incluye } });
    return NextResponse.json({ incluye: v.incluye });
  } catch (error) {
    console.error('Error PATCH /api/calendario:', error);
    return NextResponse.json({ error: 'Error al guardar' }, { status: 500 });
  }
}

export async function DELETE() {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    await prisma.usuario.update({ where: { id: user.id }, data: { calendarioToken: null } });
    return NextResponse.json({ activo: false });
  } catch (error) {
    console.error('Error DELETE /api/calendario:', error);
    return NextResponse.json({ error: 'Error al apagar el enlace' }, { status: 500 });
  }
}
