import { NextResponse } from 'next/server';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { cargarResumenSemana } from '@/lib/resumen/cargar';

/**
 * GET /api/resumen/semana → "Tu semana" (D32), dentro de la app (sin avisos push)
 * De hoy al domingo (el domingo: también la semana que viene). Sugerencias por reglas, con su acción.
 * 200 {
 *   desde, hasta, titulo, destacar, frase, semanaPasada | null,
 *   cifras: { vencen, porPlanificarHoras, libresHoras, semanaPasadaHoras },
 *   vencen: [{ id, titulo, tipo, fechaLimite, dia, materia, faltanHoras, conPlan }],     ← hasta 6
 *   sugerencias: [{ id, texto, boton, accion: { tipo, tareaId? } }]                    ← hasta 4
 * }
 * accion.tipo: planificar (abrir Planificar de esa actividad) · ver_semana · subir_horario · agregar_compromiso · agregar
 */
export async function GET() {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    return NextResponse.json(await cargarResumenSemana(user.id));
  } catch (error) {
    console.error('Error GET /api/resumen/semana:', error);
    return NextResponse.json({ error: 'Error al armar el resumen de la semana' }, { status: 500 });
  }
}
