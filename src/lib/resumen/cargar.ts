/**
 * Lee de la base lo que necesita el resumen de la semana (D32). El cálculo está en semana.ts (código puro).
 */
import { prisma } from '@/lib/prisma/cliente';
import { cargarTareas } from '@/lib/agenda/consultas';
import { cargarContextoPlan } from '@/lib/plan/cargar';
import { topeEstudio } from '@/lib/plan/planificador';
import { cargarBloquesHoras } from '@/lib/plan/horasCargar';
import { resumirHoras, semanaDe } from '@/lib/plan/horas';
import { hoyEn, sumarDias } from '@/lib/plazos/habiles';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';
import { leerModo } from '@/lib/usuarios/modo';
import { armarResumen, type DiaLibre } from './semana';
import type { HuecosDelDia } from '@/lib/plan/huecos';

const aInstante = (f: string, zona: string) => {
  const [y, m, d] = f.split('-').map(Number);
  return instanteEnZona({ y, m, d }, '00:00', zona);
};

/**
 * Tiempo libre real de cada día: los huecos (sin clases, eventos ni bloques) recortados al tope de "Mi ritmo"
 * menos lo que ya tiene planificado ese día. Los días libres del ritmo ya vienen en 0.
 */
export function libresPorDia(dias: HuecosDelDia[], topeMin: number, menosEstudio: number[], estudioPorDia: Map<string, number>): DiaLibre[] {
  return dias.map((d) => {
    const cupo = Math.max(0, topeEstudio(d.diaSemana, topeMin, menosEstudio) - (estudioPorDia.get(d.dia) ?? 0));
    return { dia: d.dia, diaSemana: d.diaSemana, libresMin: Math.min(cupo, d.libresMin) };
  });
}

export async function cargarResumenSemana(usuarioId: string, ahora: Date = new Date()) {
  const u = await prisma.usuario.findUnique({ where: { id: usuarioId }, select: { modo: true, zonaHoraria: true } });
  const zona = u?.zonaHoraria ?? 'America/La_Paz';
  const hoy = hoyEn(zona, ahora);
  const semana = semanaDe(hoy, zona);
  const domingo = hoy === semana.domingo;
  // De ahora al lunes siguiente; el domingo, hasta el fin de la semana que viene
  const fin = domingo ? aInstante(sumarDias(semana.lunes, 14), zona) : semana.fin;
  const pasada = semanaDe(sumarDias(semana.lunes, -7), zona);

  const [{ tareas }, ctx, clases, bloquesPasados] = await Promise.all([
    cargarTareas(usuarioId),
    cargarContextoPlan(usuarioId, ahora, fin, ahora),
    prisma.eventoFijo.count({
      where: { usuarioId, eliminadoEn: null, OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: ahora } }] },
    }),
    cargarBloquesHoras(usuarioId, pasada),
  ]);

  const horasPasadas = resumirHoras(bloquesPasados, pasada, ahora);
  const top = horasPasadas.porMateria.find((f) => f.materiaId !== null && f.hechas > 0);
  const dias = libresPorDia(ctx.dias, Math.round(ctx.ritmo.maxHorasDia * 60), ctx.ritmo.menosEstudio, ctx.minutosEstudioPorDia);

  return {
    desde: hoy,
    hasta: sumarDias(domingo ? sumarDias(semana.lunes, 14) : sumarDias(semana.lunes, 7), -1),
    ...armarResumen({
      ahora, zona, modo: leerModo(u?.modo), inicio: ahora, fin, tareas, dias,
      tieneHorario: clases > 0,
      semanaPasada: { horas: horasPasadas.total.hechas, top: top?.nombre ?? null },
    }),
  };
}
