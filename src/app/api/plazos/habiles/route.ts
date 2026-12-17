import { NextRequest, NextResponse } from 'next/server';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { zonaDeUsuario } from '@/lib/usuarios/zona';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';
import { esFecha, hoyEn, MAX_DIAS_HABILES, sumarDiasHabiles } from '@/lib/plazos/habiles';

/**
 * GET /api/plazos/habiles?dias=10[&desde=YYYY-MM-DD][&departamento=cochabamba]   (D30, Orbit para profesionales)
 * "Vence en 10 días hábiles" → la fecha, sin fines de semana ni feriados de Bolivia. Se cuenta desde el día siguiente a
 * `desde` (por defecto: hoy en la zona del usuario). departamento=cochabamba también salta el 14 de septiembre.
 * 200 { desde, dias, fecha, fechaTexto, diasCorridos, finesDeSemana, feriados: [{ fecha, nombre }], explicacion,
 *       fueraDeCobertura, fechaLimite }
 *   fechaLimite = ISO de ese día a las 23:59 en la zona del usuario: va tal cual en POST /api/tareas.
 * 400 = dias o desde inválidos.
 */
export async function GET(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  const q = req.nextUrl.searchParams;
  const dias = Number(q.get('dias'));
  if (!Number.isInteger(dias) || dias < 1 || dias > MAX_DIAS_HABILES) {
    return NextResponse.json({ error: `dias: un número entero de 1 a ${MAX_DIAS_HABILES}` }, { status: 400 });
  }
  const dep = q.get('departamento');
  if (dep !== null && dep !== 'cochabamba') return NextResponse.json({ error: 'departamento: cochabamba (o no mandarlo)' }, { status: 400 });

  try {
    const zona = await zonaDeUsuario(user.id);
    const desde = q.get('desde') ?? hoyEn(zona);
    if (!esFecha(desde)) return NextResponse.json({ error: 'desde: usa YYYY-MM-DD' }, { status: 400 });

    const r = sumarDiasHabiles(desde, dias, { departamento: dep });
    const [y, m, d] = r.fecha.split('-').map(Number);
    return NextResponse.json({ ...r, fechaLimite: instanteEnZona({ y, m, d }, '23:59', zona).toISOString() });
  } catch (error) {
    console.error('Error GET /api/plazos/habiles:', error);
    return NextResponse.json({ error: 'Error al calcular el plazo' }, { status: 500 });
  }
}
