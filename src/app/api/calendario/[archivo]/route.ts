import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/cliente';
import { calendarioDeUsuario } from '@/lib/calendario/cargar';
import { origenPublico, tokenValido } from '@/lib/calendario/enlace';

/**
 * GET /api/calendario/<token>.ics — el calendario al que se suscriben Google Calendar, iPhone y Outlook (D26).
 * Sin sesión: el token es la llave. Token inválido, cambiado o apagado → 404 (sin decir cuál de las tres).
 */
export const dynamic = 'force-dynamic';

type Contexto = { params: Promise<{ archivo: string }> };

const noEncontrado = () => new NextResponse('No encontrado', { status: 404, headers: { 'Cache-Control': 'no-store' } });

export async function GET(req: NextRequest, { params }: Contexto) {
  const { archivo } = await params;
  const token = archivo.replace(/\.ics$/i, '');
  if (!tokenValido(token)) return noEncontrado();
  try {
    const u = await prisma.usuario.findUnique({ where: { calendarioToken: token }, select: { id: true } });
    if (!u) return noEncontrado();
    const cal = await calendarioDeUsuario(u.id, origenPublico(req));
    if (!cal) return noEncontrado();
    return new NextResponse(cal.texto, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="orbit.ics"',
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
      },
    });
  } catch (error) {
    console.error('Error GET /api/calendario/[archivo]:', error);
    return new NextResponse('Error', { status: 500 });
  }
}
