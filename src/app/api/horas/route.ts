import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/cliente';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { zonaDeUsuario } from '@/lib/usuarios/zona';
import { leerModo, VOCABULARIO } from '@/lib/usuarios/modo';
import { fechaDeSemana, horasACsv, resumirHoras, semanaDe, type BloqueHoras } from '@/lib/plan/horas';

/**
 * GET /api/horas[?semana=YYYY-MM-DD][&formato=csv]   (D30)
 * Horas de la semana (lunes a domingo, la que contiene `semana`; por defecto la actual) por materia o proyecto,
 * sumando los bloques del plan. hechas = lo que ya pasó · planificadas = todo lo de la semana.
 * 200 { desde, hasta, total: { hechas, planificadas }, porMateria: [{ materiaId, nombre, color, hechas, planificadas }] }
 *   materiaId null = actividades sin materia/proyecto (nombre null: el front pone "Otros"). Horas con un decimal.
 * formato=csv → archivo "horas-orbit-<lunes>.csv" (una fila por bloque; ";" y coma decimal, para Excel en español).
 */
export async function GET(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const q = req.nextUrl.searchParams;
  const formato = q.get('formato');
  if (formato !== null && formato !== 'csv') return NextResponse.json({ error: 'formato: csv (o no mandarlo)' }, { status: 400 });

  try {
    const [zona, u] = await Promise.all([
      zonaDeUsuario(user.id),
      prisma.usuario.findUnique({ where: { id: user.id }, select: { modo: true } }),
    ]);
    const fecha = fechaDeSemana(q.get('semana'), zona);
    if (!fecha) return NextResponse.json({ error: 'semana: usa YYYY-MM-DD' }, { status: 400 });
    const semana = semanaDe(fecha, zona);
    const ahora = new Date();

    const filas = await prisma.sugerencia.findMany({
      where: {
        usuarioId: user.id, estado: { in: ['aceptada', 'cumplida'] }, tarea: { eliminadoEn: null },
        fechaInicio: { lt: semana.fin }, fechaFin: { gt: semana.inicio },
      },
      select: {
        fechaInicio: true, fechaFin: true,
        tarea: { select: { titulo: true, materia: { select: { id: true, nombre: true, color: true, eliminadoEn: true } } } },
      },
      orderBy: { fechaInicio: 'asc' },
    });
    const bloques: BloqueHoras[] = filas.map((f) => ({
      inicio: f.fechaInicio, fin: f.fechaFin, tarea: f.tarea.titulo,
      materia: f.tarea.materia && !f.tarea.materia.eliminadoEn
        ? { id: f.tarea.materia.id, nombre: f.tarea.materia.nombre, color: f.tarea.materia.color }
        : null,
    }));

    if (formato === 'csv') {
      const voc = VOCABULARIO[leerModo(u?.modo)];
      const csv = horasACsv(bloques, semana, ahora, zona, { materia: voc.materia, tarea: voc.tarea });
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="horas-orbit-${semana.lunes}.csv"`,
          'Cache-Control': 'no-store',
        },
      });
    }
    return NextResponse.json({ desde: semana.lunes, hasta: semana.domingo, ...resumirHoras(bloques, semana, ahora) });
  } catch (error) {
    console.error('Error GET /api/horas:', error);
    return NextResponse.json({ error: 'Error al sumar las horas' }, { status: 500 });
  }
}
