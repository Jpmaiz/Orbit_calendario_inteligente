/**
 * Lo que el usuario YA tiene en Orbit, para cruzarlo con lo importado (D27).
 * Además de lo vigente, trae todo lo que tenga un UID de este archivo (aunque esté borrado o hecho):
 * así una reimportación reconoce lo que ya entró, lo que cambió y lo que el usuario borró a propósito.
 */
import { prisma } from '@/lib/prisma/cliente';
import { periodoVigente } from '@/lib/periodos/periodos';
import type { Candidato } from './clasificar';
import type { ContextoImportacion } from './vista';

const DIA = 86_400_000;

export async function cargarContextoImportacion(
  usuarioId: string, zona: string, candidatos: Candidato[], ahora: Date,
): Promise<ContextoImportacion> {
  const uids = candidatos.flatMap((c) => (c.uid ? [c.uid] : []));
  const uidsClase = candidatos.flatMap((c) => Object.values(c.uidPorDia));
  const desde = new Date(ahora.getTime() - 2 * DIA), hasta = new Date(ahora.getTime() + 125 * DIA);

  const [materias, alias, clases, eventos, tareas, periodo] = await Promise.all([
    prisma.materia.findMany({ where: { usuarioId, eliminadoEn: null }, select: { id: true, nombre: true, codigo: true } }),
    prisma.aliasMateria.findMany({ where: { usuarioId }, select: { alias: true, materiaId: true } }),
    prisma.eventoFijo.findMany({
      where: { usuarioId, OR: [{ eliminadoEn: null }, ...(uidsClase.length ? [{ uidExterno: { in: uidsClase } }] : [])] },
      select: {
        id: true, titulo: true, materiaId: true, diaSemana: true, horaInicio: true, horaFin: true,
        vigenteDesde: true, vigenteHasta: true, uidExterno: true, eliminadoEn: true,
      },
    }),
    prisma.evento.findMany({
      where: {
        usuarioId,
        OR: [{ eliminadoEn: null, inicio: { gte: desde, lte: hasta } }, ...(uids.length ? [{ uidExterno: { in: uids } }] : [])],
      },
      select: { id: true, titulo: true, inicio: true, fin: true, materiaId: true, uidExterno: true, eliminadoEn: true },
    }),
    prisma.tarea.findMany({
      where: {
        usuarioId,
        OR: [
          { eliminadoEn: null, estado: 'pendiente', fechaLimite: { gte: desde, lte: hasta } },
          ...(uids.length ? [{ uidExterno: { in: uids } }] : []),
        ],
      },
      select: {
        id: true, titulo: true, tipo: true, fechaLimite: true, horaDefinida: true, materiaId: true, estado: true,
        uidExterno: true, eliminadoEn: true, materia: { select: { nombre: true } },
      },
    }),
    periodoVigente(usuarioId, ahora),
  ]);

  return {
    zona, ahora, materias, alias, clases, eventos,
    tareas: tareas.map(({ materia, ...t }) => ({ ...t, materiaNombre: materia?.nombre ?? null })),
    periodo: periodo ? { nombre: periodo.nombre, inicio: periodo.inicio, fin: periodo.fin } : null,
  };
}
