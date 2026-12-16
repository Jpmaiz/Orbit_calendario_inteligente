import { NextRequest, NextResponse } from 'next/server';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { confirmarImportacion, validarDecisiones } from '@/lib/importar/guardar';

/**
 * POST /api/importar/confirmar (D27)
 * Body: { importacionId, items: [{ indice, materia?, tipo?, esLaMisma? }] }
 *   - Los ítems que vienen son los que se importan (los demás no).
 *   - materia: { accion: 'vincular', materiaId } | { accion: 'crear', nombre, codigo? } | { accion: 'ninguna' }; si no viene, la propuesta.
 *   - tipo: examen | tarea | entrega | proyecto | exposicion (solo actividades; si no viene, el propuesto).
 *   - esLaMisma: para estado "parecido" (true por defecto = no se crea, se vincula; false = se crea aparte).
 *   - Estado "horario_cambio" o "actualiza" incluido = aplicar el cambio. "ya_esta" no hace nada.
 * 201 { importacionId, creados: { tareas, eventos, clases, materias }, actualizados, omitidos: [{ indice, titulo, motivo }] }
 * Idempotente: un reintento devuelve lo mismo con repetido: true.
 */
export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }
  const v = validarDecisiones(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  try {
    const r = await confirmarImportacion(user.id, v.importacionId, v.decisiones);
    return NextResponse.json(r.cuerpo, { status: r.status });
  } catch (error) {
    console.error('Error en /api/importar/confirmar:', error);
    return NextResponse.json({ error: 'Error al guardar la importación' }, { status: 500 });
  }
}
