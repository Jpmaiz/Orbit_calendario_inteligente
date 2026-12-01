/**
 * Arma el calendario .ics de un usuario con lo que eligió incluir (D26).
 * Lo que vino de otro calendario (origen "ics" o "google") NO se exporta: ya está allá, y volver a mandarlo lo duplicaría.
 */
import { prisma } from '@/lib/prisma/cliente';
import { armarCalendario, type EventoIcs } from './ics';
import { leerPreferenciasCalendario } from './preferencias';
import { bloqueAIcs, claseAIcs, CONFIG_CALENDARIO, eventoAIcs, tareaAIcs } from './exportar';

const DIA_MS = 24 * 3_600_000;
const DE_AFUERA = ['ics', 'google'];

export async function calendarioDeUsuario(
  usuarioId: string, origen: string | null, ahora: Date = new Date(),
): Promise<{ texto: string; cantidad: number } | null> {
  const u = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { zonaHoraria: true, calendario: true, eliminadoEn: true },
  });
  if (!u || u.eliminadoEn) return null;
  const zona = u.zonaHoraria;
  const incluye = leerPreferenciasCalendario(u.calendario);
  const desde = new Date(ahora.getTime() - CONFIG_CALENDARIO.diasAtras * DIA_MS);
  const hasta = new Date(ahora.getTime() + CONFIG_CALENDARIO.diasAdelante * DIA_MS);
  const url = origen ? `${origen}/dia` : null;
  const materia = { select: { nombre: true } } as const;

  const [clases, tareas, eventos, bloques, sinClase] = await Promise.all([
    incluye.clases
      ? prisma.eventoFijo.findMany({
        where: { usuarioId, eliminadoEn: null, origen: { notIn: DE_AFUERA }, OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: desde } }] },
        select: { id: true, titulo: true, diaSemana: true, horaInicio: true, horaFin: true, ubicacion: true, vigenteDesde: true, vigenteHasta: true, modificadoEn: true, notas: true, materia },
        orderBy: [{ diaSemana: 'asc' }, { horaInicio: 'asc' }],
      })
      : [],
    incluye.actividades
      ? prisma.tarea.findMany({
        where: { usuarioId, eliminadoEn: null, origen: { notIn: DE_AFUERA }, fechaLimite: { gte: desde, lte: hasta } },
        select: { id: true, titulo: true, tipo: true, fechaLimite: true, horaDefinida: true, duracionMin: true, descripcion: true, modificadoEn: true, materia },
        orderBy: { fechaLimite: 'asc' },
      })
      : [],
    incluye.actividades
      ? prisma.evento.findMany({
        where: { usuarioId, eliminadoEn: null, origen: { notIn: DE_AFUERA }, inicio: { gte: desde, lte: hasta } },
        select: { id: true, titulo: true, inicio: true, fin: true, ubicacion: true, descripcion: true, modificadoEn: true, materia },
        orderBy: { inicio: 'asc' },
      })
      : [],
    incluye.estudio
      ? prisma.sugerencia.findMany({
        where: {
          usuarioId, estado: { in: ['aceptada', 'cumplida'] }, tarea: { eliminadoEn: null },
          fechaInicio: { gte: new Date(ahora.getTime() - CONFIG_CALENDARIO.bloquesDiasAtras * DIA_MS), lte: hasta },
        },
        select: { id: true, fechaInicio: true, fechaFin: true, motivo: true, modificadoEn: true, tarea: { select: { titulo: true, materia } } },
        orderBy: { fechaInicio: 'asc' },
      })
      : [],
    // Días sin clase (D28): se quitan de la repetición semanal
    incluye.clases
      ? prisma.sesionClase.findMany({ where: { usuarioId, sinClase: true, fecha: { gte: desde } }, select: { eventoFijoId: true, fecha: true } })
      : [],
  ]);
  const sinClasePor = new Map<string, string[]>();
  for (const x of sinClase) sinClasePor.set(x.eventoFijoId, [...(sinClasePor.get(x.eventoFijoId) ?? []), x.fecha.toISOString().slice(0, 10)]);

  const lista: EventoIcs[] = [
    ...clases.map((c) => claseAIcs({ ...c, materia: c.materia?.nombre ?? null, sinClase: sinClasePor.get(c.id) }, zona, ahora))
      .filter((e): e is EventoIcs => e !== null),
    ...tareas.map((t) => tareaAIcs({ ...t, materia: t.materia?.nombre ?? null }, zona, url)),
    ...eventos.map((e) => eventoAIcs({ ...e, materia: e.materia?.nombre ?? null })),
    ...bloques.map((b) => bloqueAIcs({
      id: b.id, inicio: b.fechaInicio, fin: b.fechaFin, motivo: b.motivo, tarea: b.tarea.titulo,
      materia: b.tarea.materia?.nombre ?? null, modificadoEn: b.modificadoEn,
    }, url)),
  ];
  return { texto: armarCalendario(lista, { nombre: 'Orbit', zona, ahora }), cantidad: lista.length };
}
