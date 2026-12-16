import { NextRequest, NextResponse } from 'next/server';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { deshacerImportacion } from '@/lib/importar/guardar';

/**
 * POST /api/importar/deshacer  Body: { importacionId } (D27)
 * Borra lo que entró, devuelve lo actualizado a como estaba y quita los vínculos. Hasta 7 días después.
 * 200 { deshecha: true, borrados, restaurados }
 */
export async function POST(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { importacionId?: unknown } | null;
  if (typeof body?.importacionId !== 'string' || !body.importacionId) return NextResponse.json({ error: 'Falta importacionId' }, { status: 400 });
  try {
    const r = await deshacerImportacion(user.id, body.importacionId);
    return NextResponse.json(r.cuerpo, { status: r.status });
  } catch (error) {
    console.error('Error en /api/importar/deshacer:', error);
    return NextResponse.json({ error: 'Error al deshacer la importación' }, { status: 500 });
  }
}
