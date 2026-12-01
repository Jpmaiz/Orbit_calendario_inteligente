import { NextRequest, NextResponse } from 'next/server';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { calendarioDeUsuario } from '@/lib/calendario/cargar';
import { origenPublico } from '@/lib/calendario/enlace';

/**
 * GET /api/calendario/descargar → orbit.ics (copia suelta, con lo que el usuario eligió incluir).
 * No se actualiza sola: para eso está el enlace de suscripción (POST /api/calendario).
 */
export async function GET(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const cal = await calendarioDeUsuario(user.id, origenPublico(req));
    if (!cal) return NextResponse.json({ error: 'Usuario no encontrado' }, { status: 404 });
    return new NextResponse(cal.texto, {
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'attachment; filename="orbit.ics"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    console.error('Error GET /api/calendario/descargar:', error);
    return NextResponse.json({ error: 'Error al armar el calendario' }, { status: 500 });
  }
}
