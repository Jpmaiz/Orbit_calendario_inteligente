import { prisma } from '@/lib/prisma/cliente';
import type { BloqueHoras } from './horas';

/** Bloques del plan (aceptados o cumplidos) que tocan el rango, con su actividad y materia/proyecto. */
export async function cargarBloquesHoras(usuarioId: string, rango: { inicio: Date; fin: Date }): Promise<BloqueHoras[]> {
  const filas = await prisma.sugerencia.findMany({
    where: {
      usuarioId, estado: { in: ['aceptada', 'cumplida'] }, tarea: { eliminadoEn: null },
      fechaInicio: { lt: rango.fin }, fechaFin: { gt: rango.inicio },
    },
    select: {
      fechaInicio: true, fechaFin: true,
      tarea: { select: { titulo: true, materia: { select: { id: true, nombre: true, color: true, eliminadoEn: true } } } },
    },
    orderBy: { fechaInicio: 'asc' },
  });
  return filas.map((f) => ({
    inicio: f.fechaInicio, fin: f.fechaFin, tarea: f.tarea.titulo,
    materia: f.tarea.materia && !f.tarea.materia.eliminadoEn
      ? { id: f.tarea.materia.id, nombre: f.tarea.materia.nombre, color: f.tarea.materia.color }
      : null,
  }));
}
