/**
 * Confirmar y deshacer una importación (D27).
 *
 * Confirmar: el front manda SOLO lo que el usuario decidió (qué incluir, materia, tipo, "es la misma"); las fechas,
 * horas y UIDs salen de lo que se guardó al leer el archivo (InterpretacionIA), nunca del front.
 * - Idempotente: cada importación se confirma una vez (un reintento devuelve el mismo resultado).
 * - En una transacción: si algo falla, no queda nada a medias.
 * - Lo nuevo se crea con origen "ics" y su UID; lo que cambió se actualiza; lo que ya estaba se "vincula" (se le pone
 *   el UID) para que la próxima importación lo reconozca solo.
 * - Cada materia nueva se crea una sola vez, y lo que el usuario corrige se aprende como alias.
 *
 * Deshacer: borra lo creado, devuelve lo actualizado a como estaba y quita los vínculos. Hasta 7 días después.
 */
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma/cliente';
import { periodoVigente } from '@/lib/periodos/periodos';
import { normalizarNombre } from '@/lib/borrador/enriquecer';
import { validarMateria, type MateriaElegida } from '@/lib/borrador/validarConfirmacion';
import { estimar } from '@/lib/estimacion/rubrica';
import { aplicarFactor, factorPersonal } from '@/lib/estimacion/personal';
import { cargarAprendizaje } from '@/lib/aprendizaje/senales';
import { tieneDuracion } from '@/lib/tareas/duracion';
import { olvidarDisponibilidad } from '@/lib/plan/disponibilidad';
import type { TipoTarea } from './clasificar';
import type { ItemImportado } from './vista';

export const TIPO_ENTRADA = 'calendario';
const TIPOS: TipoTarea[] = ['examen', 'tarea', 'entrega', 'proyecto', 'exposicion'];
const DIAS_PARA_DESHACER = 7;

export type Decision = { indice: number; materia: MateriaElegida | null; tipo: TipoTarea | null; esLaMisma: boolean | null };
type Modelo = 'tarea' | 'evento' | 'clase';
type Cambio = { modelo: Modelo; id: string; antes: Record<string, string | boolean | null> };

export type ResultadoImportacion = {
  creados: { tareas: string[]; eventos: string[]; clases: string[]; materias: { id: string; nombre: string }[] };
  actualizados: Cambio[];
  vinculados: { modelo: Modelo; id: string }[];
  omitidos: { indice: number; titulo: string; motivo: string }[];
};

type Respuesta = { status: number; cuerpo: Record<string, unknown> };

/** Valida { importacionId, items: [{ indice, materia?, tipo?, esLaMisma? }] }. Los ítems que vienen son los que se incluyen. */
export function validarDecisiones(body: unknown):
  { ok: true; importacionId: string; decisiones: Map<number, Decision> } | { ok: false; error: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  if (typeof b.importacionId !== 'string' || !b.importacionId) return { ok: false, error: 'Falta importacionId' };
  if (!Array.isArray(b.items) || b.items.length > 400) return { ok: false, error: 'items: lista de hasta 400 { indice, materia?, tipo?, esLaMisma? }' };
  const decisiones = new Map<number, Decision>();
  for (const x of b.items as Record<string, unknown>[]) {
    const indice = x?.indice;
    if (!Number.isInteger(indice) || (indice as number) < 0 || (indice as number) >= 400) return { ok: false, error: 'indice inválido' };
    if (decisiones.has(indice as number)) return { ok: false, error: `indice ${indice} repetido` };
    let materia: MateriaElegida | null = null;
    if (x.materia !== undefined) {
      const v = validarMateria(x.materia);
      if (!v.ok) return { ok: false, error: `Ítem ${indice}: ${v.error}` };
      materia = v.valor;
    }
    if (x.tipo !== undefined && !TIPOS.includes(x.tipo as TipoTarea)) return { ok: false, error: `Ítem ${indice}: tipo inválido` };
    if (x.esLaMisma !== undefined && typeof x.esLaMisma !== 'boolean') return { ok: false, error: `Ítem ${indice}: esLaMisma es true o false` };
    decisiones.set(indice as number, {
      indice: indice as number, materia, tipo: (x.tipo as TipoTarea) ?? null, esLaMisma: (x.esLaMisma as boolean) ?? null,
    });
  }
  return { ok: true, importacionId: b.importacionId, decisiones };
}

function materiaPropuestaComoElegida(item: ItemImportado): MateriaElegida {
  const p = item.materiaPropuesta;
  if (p.accion === 'vincular') return { accion: 'vincular', materiaId: p.materiaId };
  if (p.accion === 'crear') return { accion: 'crear', nombre: p.nombre.slice(0, 100), codigo: p.codigo };
  return { accion: 'ninguna' };
}

const iso = (d: Date | null) => (d ? d.toISOString() : null);
const fecha = (s: string | null) => (s ? new Date(s) : null);

class YaConfirmada extends Error {}

export async function confirmarImportacion(usuarioId: string, importacionId: string, decisiones: Map<number, Decision>): Promise<Respuesta> {
  const registro = await prisma.interpretacionIA.findFirst({
    where: { id: importacionId, usuarioId, tipoEntrada: TIPO_ENTRADA },
    select: { estado: true, resultado: true, respuestaIa: true },
  });
  if (!registro) return { status: 404, cuerpo: { error: 'Importación no encontrada' } };
  if (registro.estado === 'aplicada') return { status: 200, cuerpo: { ...resumenDe(registro.resultado as ResultadoImportacion), importacionId, repetido: true } };
  if (registro.estado !== 'pendiente') return { status: 409, cuerpo: { error: 'Esta importación ya no se puede confirmar' } };

  const items = ((registro.respuestaIa as { items?: ItemImportado[] } | null)?.items ?? []);
  for (const i of decisiones.keys()) if (!items[i]) return { status: 400, cuerpo: { error: `No existe el ítem ${i}` } };
  const elegida = (it: ItemImportado) => decisiones.get(it.indice)?.materia ?? materiaPropuestaComoElegida(it);

  // Las materias a vincular tienen que ser del usuario
  const ids = [...new Set(items.flatMap((it) => (decisiones.has(it.indice) && elegida(it).accion === 'vincular'
    ? [(elegida(it) as { materiaId: string }).materiaId] : [])))];
  const propias = await prisma.materia.findMany({ where: { id: { in: ids }, usuarioId, eliminadoEn: null }, select: { id: true, nombre: true } });
  if (propias.length !== ids.length) return { status: 400, cuerpo: { error: 'Alguna materia no existe o no es tuya' } };

  const periodo = await periodoVigente(usuarioId);
  const aprendido = await cargarAprendizaje(usuarioId);
  const ahora = new Date();

  try {
    const resultado = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const reserva = await tx.interpretacionIA.updateMany({
        where: { id: importacionId, usuarioId, estado: 'pendiente' }, data: { estado: 'aplicada' },
      });
      if (reserva.count === 0) throw new YaConfirmada();

      const r: ResultadoImportacion = { creados: { tareas: [], eventos: [], clases: [], materias: [] }, actualizados: [], vinculados: [], omitidos: [] };

      // UIDs que ya están en uso (otra importación entró entre leer y confirmar): no se repiten
      const uidsTE = items.flatMap((it) => (it.interno.uid ? [it.interno.uid] : []));
      const uidsC = items.flatMap((it) => Object.values(it.interno.uidPorDia));
      const [usadosT, usadosE, usadosC] = await Promise.all([
        tx.tarea.findMany({ where: { usuarioId, uidExterno: { in: uidsTE } }, select: { uidExterno: true } }),
        tx.evento.findMany({ where: { usuarioId, uidExterno: { in: uidsTE } }, select: { uidExterno: true } }),
        tx.eventoFijo.findMany({ where: { usuarioId, uidExterno: { in: uidsC } }, select: { uidExterno: true } }),
      ]);
      const usados = { tarea: new Set(usadosT.map((x) => x.uidExterno!)), evento: new Set(usadosE.map((x) => x.uidExterno!)), clase: new Set(usadosC.map((x) => x.uidExterno!)) };
      const libre = (modelo: Modelo, uid: string | null | undefined) => {
        if (!uid || usados[modelo].has(uid)) return null;
        usados[modelo].add(uid);
        return uid;
      };

      // 1) Materias nuevas: una sola vez por nombre (y reusar la que ya existe con ese nombre)
      const existentes = await tx.materia.findMany({ where: { usuarioId, eliminadoEn: null }, select: { id: true, nombre: true } });
      const idPorClave = new Map<string, string>();
      const materiasNuevas: Prisma.MateriaCreateManyInput[] = [];
      for (const it of items) {
        const m = elegida(it);
        if (!decisiones.has(it.indice) || m.accion !== 'crear') continue;
        const clave = normalizarNombre(m.nombre);
        if (idPorClave.has(clave)) continue;
        const ya = existentes.find((x) => normalizarNombre(x.nombre) === clave);
        if (ya) { idPorClave.set(clave, ya.id); continue; }
        const nueva = { id: randomUUID(), usuarioId, nombre: m.nombre, codigo: m.codigo ? m.codigo.trim().toUpperCase().slice(0, 30) : null, semestre: periodo?.nombre ?? null };
        materiasNuevas.push(nueva);
        idPorClave.set(clave, nueva.id);
        r.creados.materias.push({ id: nueva.id, nombre: nueva.nombre });
      }
      if (materiasNuevas.length) await tx.materia.createMany({ data: materiasNuevas });
      const materiaIdDe = (it: ItemImportado) => {
        const m = elegida(it);
        return m.accion === 'vincular' ? m.materiaId : m.accion === 'crear' ? idPorClave.get(normalizarNombre(m.nombre)) ?? null : null;
      };

      const tareasNuevas: Prisma.TareaCreateManyInput[] = [];
      const eventosNuevos: Prisma.EventoCreateManyInput[] = [];
      const clasesNuevas: Prisma.EventoFijoCreateManyInput[] = [];

      const vincular = async (modelo: Modelo, id: string, uid: string | null | undefined) => {
        const u = libre(modelo, uid);
        if (!u) return;
        const where = { id, usuarioId, uidExterno: null };
        const n = modelo === 'tarea' ? await tx.tarea.updateMany({ where, data: { uidExterno: u } })
          : modelo === 'evento' ? await tx.evento.updateMany({ where, data: { uidExterno: u } })
          : await tx.eventoFijo.updateMany({ where, data: { uidExterno: u } });
        if (n.count) r.vinculados.push({ modelo, id });
      };

      for (const it of items) {
        const d = decisiones.get(it.indice);
        const incluir = d !== undefined;
        const ref = it.interno.referencia;

        // Lo que ya estaba (por parecido, no por UID): se vincula aunque no se incluya, para reconocerlo la próxima vez
        if (ref && it.estado === 'ya_esta') await vincular(ref.modelo, ref.id, it.interno.uid);
        for (const k of it.interno.clases) if (k.accion === 'ya') await vincular('clase', k.id, it.interno.uidPorDia[k.dia]);
        if (!incluir) continue;

        const materiaId = materiaIdDe(it);

        if (it.clase === 'tarea' && it.inicio) {
          const tipo = d.tipo ?? it.tipo ?? 'tarea';
          const inicio = new Date(it.inicio);
          if ((it.estado === 'actualiza' || it.estado === 'borrado') && ref?.modelo === 'tarea') {
            const antes = await tx.tarea.findFirst({ where: { id: ref.id, usuarioId }, select: { titulo: true, fechaLimite: true, horaDefinida: true, eliminadoEn: true } });
            if (!antes) { r.omitidos.push({ indice: it.indice, titulo: it.titulo, motivo: 'Ya no existe en Orbit' }); continue; }
            await tx.tarea.update({ where: { id: ref.id }, data: { titulo: it.titulo.slice(0, 200), fechaLimite: inicio, horaDefinida: it.horaDefinida, eliminadoEn: null } });
            r.actualizados.push({ modelo: 'tarea', id: ref.id, antes: { titulo: antes.titulo, fechaLimite: iso(antes.fechaLimite), horaDefinida: antes.horaDefinida, eliminadoEn: iso(antes.eliminadoEn) } });
            continue;
          }
          if (it.estado === 'parecido' && ref && d.esLaMisma !== false) { await vincular('tarea', ref.id, it.interno.uid); continue; }
          if (it.estado === 'ya_esta' && ref) continue;
          const est = estimar(tipo, null);
          const personal = factorPersonal(aprendido.horas, materiaId, tipo, ahora);
          const horas = aplicarFactor(est.horas, personal.factor);
          const id = randomUUID();
          tareasNuevas.push({
            id, usuarioId, materiaId, titulo: it.titulo.slice(0, 200), tipo, fechaLimite: inicio, horaDefinida: it.horaDefinida,
            descripcion: it.descripcion?.slice(0, 2000) ?? null, duracionMin: tieneDuracion(tipo) ? it.duracionMin : null,
            prioridad: est.importancia, estado: 'pendiente', origen: 'ics', uidExterno: libre('tarea', it.interno.uid),
            duracionEstMin: Math.round(horas * 60), dificultad: est.dificultad,
            estimacion: {
              horas, horasPromedio: est.horas, factorPersonal: personal.factor, datosPersonales: personal.datos,
              dificultad: est.dificultad, importancia: est.importancia, origen: est.origen,
              escala: est.escala, rango: est.rango, razones: est.razones, supuestos: est.supuestos, lectura: null,
            } as object,
          });
          r.creados.tareas.push(id);
        } else if (it.clase === 'evento' && it.inicio) {
          const inicio = new Date(it.inicio);
          const fin = it.fin && new Date(it.fin) > inicio ? new Date(it.fin) : null;
          if ((it.estado === 'actualiza' || it.estado === 'borrado') && ref?.modelo === 'evento') {
            const antes = await tx.evento.findFirst({ where: { id: ref.id, usuarioId }, select: { titulo: true, inicio: true, fin: true, eliminadoEn: true } });
            if (!antes) { r.omitidos.push({ indice: it.indice, titulo: it.titulo, motivo: 'Ya no existe en Orbit' }); continue; }
            await tx.evento.update({ where: { id: ref.id }, data: { titulo: it.titulo.slice(0, 200), inicio, fin, eliminadoEn: null } });
            r.actualizados.push({ modelo: 'evento', id: ref.id, antes: { titulo: antes.titulo, inicio: iso(antes.inicio), fin: iso(antes.fin), eliminadoEn: iso(antes.eliminadoEn) } });
            continue;
          }
          if (it.estado === 'ya_esta' && ref) continue;
          const id = randomUUID();
          eventosNuevos.push({
            id, usuarioId, materiaId, titulo: it.titulo.slice(0, 200), inicio, fin, ubicacion: it.ubicacion?.slice(0, 200) ?? null,
            descripcion: it.descripcion?.slice(0, 2000) ?? null, origen: 'ics', uidExterno: libre('evento', it.interno.uid),
          });
          r.creados.eventos.push(id);
        } else if (it.clase === 'evento_fijo' && it.hora && it.horaFin) {
          // Cambio de horario o clase borrada: se actualiza la que ya existe
          for (const k of it.interno.clases) {
            // "cambia": el usuario aceptó el horario nuevo. "borrado": solo si pidió traer de vuelta esa clase
            if (k.accion === 'ya' || (k.accion === 'borrado' && it.estado !== 'borrado')) continue;
            const antes = await tx.eventoFijo.findFirst({ where: { id: k.id, usuarioId }, select: { horaInicio: true, horaFin: true, eliminadoEn: true, uidExterno: true } });
            if (!antes) continue;
            await tx.eventoFijo.update({
              where: { id: k.id },
              data: { horaInicio: it.hora, horaFin: it.horaFin, eliminadoEn: null, ...(antes.uidExterno ? {} : { uidExterno: libre('clase', it.interno.uidPorDia[k.dia]) }) },
            });
            r.actualizados.push({ modelo: 'clase', id: k.id, antes: { horaInicio: antes.horaInicio, horaFin: antes.horaFin, eliminadoEn: iso(antes.eliminadoEn), uidExterno: antes.uidExterno } });
          }
          for (const dia of it.interno.diasNuevos) {
            const id = randomUUID();
            clasesNuevas.push({
              id, usuarioId, materiaId, titulo: it.titulo.slice(0, 200), diaSemana: dia, horaInicio: it.hora, horaFin: it.horaFin,
              ubicacion: it.ubicacion?.slice(0, 200) ?? null, origen: 'ics', uidExterno: libre('clase', it.interno.uidPorDia[dia]),
              vigenteDesde: fecha(it.vigencia?.desde ?? null) ?? periodo?.inicio ?? null,
              vigenteHasta: fecha(it.vigencia?.hasta ?? null) ?? periodo?.fin ?? null,
            });
            r.creados.clases.push(id);
          }
        }

        // Aprender alias: el nombre que traía el archivo apunta a la materia que quedó
        const m = elegida(it);
        if (m.accion === 'vincular' && it.interno.materiaDetectada) {
          const alias = normalizarNombre(it.interno.materiaDetectada);
          const propia = propias.find((x) => x.id === m.materiaId);
          if (alias && propia && alias !== normalizarNombre(propia.nombre)) {
            await tx.aliasMateria.upsert({
              where: { usuarioId_alias: { usuarioId, alias } },
              update: { materiaId: m.materiaId },
              create: { usuarioId, alias, materiaId: m.materiaId },
            });
          }
        }
      }

      if (tareasNuevas.length) await tx.tarea.createMany({ data: tareasNuevas });
      if (eventosNuevos.length) await tx.evento.createMany({ data: eventosNuevos });
      if (clasesNuevas.length) await tx.eventoFijo.createMany({ data: clasesNuevas });
      await tx.interpretacionIA.update({ where: { id: importacionId }, data: { resultado: r as object } });
      return r;
    }, { timeout: 30_000 });

    olvidarDisponibilidad(usuarioId);
    return { status: 201, cuerpo: { ...resumenDe(resultado), importacionId } };
  } catch (error) {
    if (error instanceof YaConfirmada) {
      const previa = await prisma.interpretacionIA.findFirst({ where: { id: importacionId, usuarioId }, select: { resultado: true } });
      return { status: 200, cuerpo: { ...resumenDe(previa?.resultado as ResultadoImportacion), importacionId, repetido: true } };
    }
    throw error;
  }
}

/** Lo que ve el front: cuántas cosas entraron y qué se omitió. */
export function resumenDe(r: ResultadoImportacion | null | undefined) {
  if (!r) return { creados: { tareas: 0, eventos: 0, clases: 0, materias: 0 }, actualizados: 0, omitidos: [] };
  return {
    creados: { tareas: r.creados.tareas.length, eventos: r.creados.eventos.length, clases: r.creados.clases.length, materias: r.creados.materias.length },
    actualizados: r.actualizados.length,
    omitidos: r.omitidos,
  };
}

export async function deshacerImportacion(usuarioId: string, importacionId: string): Promise<Respuesta> {
  const registro = await prisma.interpretacionIA.findFirst({
    where: { id: importacionId, usuarioId, tipoEntrada: TIPO_ENTRADA },
    select: { estado: true, resultado: true, creadoEn: true },
  });
  if (!registro) return { status: 404, cuerpo: { error: 'Importación no encontrada' } };
  if (registro.estado === 'deshecha') return { status: 200, cuerpo: { deshecha: true, repetido: true } };
  if (registro.estado !== 'aplicada') return { status: 409, cuerpo: { error: 'Esta importación no se guardó' } };
  if (Date.now() - registro.creadoEn.getTime() > DIAS_PARA_DESHACER * 86_400_000) {
    return { status: 409, cuerpo: { error: `Solo se puede deshacer durante ${DIAS_PARA_DESHACER} días` } };
  }
  const r = registro.resultado as ResultadoImportacion;
  const ahora = new Date();

  await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
    const ok = await tx.interpretacionIA.updateMany({ where: { id: importacionId, usuarioId, estado: 'aplicada' }, data: { estado: 'deshecha' } });
    if (ok.count === 0) return;
    // Lo creado se borra (y suelta su UID: si vuelve a importar, entra como nuevo)
    const borrar = { eliminadoEn: ahora, uidExterno: null };
    await tx.tarea.updateMany({ where: { id: { in: r.creados.tareas }, usuarioId }, data: borrar });
    await tx.evento.updateMany({ where: { id: { in: r.creados.eventos }, usuarioId }, data: borrar });
    await tx.eventoFijo.updateMany({ where: { id: { in: r.creados.clases }, usuarioId }, data: borrar });
    // Lo actualizado vuelve a como estaba
    for (const c of r.actualizados) {
      const a = c.antes;
      if (c.modelo === 'tarea') {
        await tx.tarea.updateMany({ where: { id: c.id, usuarioId }, data: { titulo: a.titulo as string, fechaLimite: fecha(a.fechaLimite as string)!, horaDefinida: a.horaDefinida as boolean, eliminadoEn: fecha(a.eliminadoEn as string | null) } });
      } else if (c.modelo === 'evento') {
        await tx.evento.updateMany({ where: { id: c.id, usuarioId }, data: { titulo: a.titulo as string, inicio: fecha(a.inicio as string)!, fin: fecha(a.fin as string | null), eliminadoEn: fecha(a.eliminadoEn as string | null) } });
      } else {
        await tx.eventoFijo.updateMany({ where: { id: c.id, usuarioId }, data: { horaInicio: a.horaInicio as string, horaFin: a.horaFin as string, eliminadoEn: fecha(a.eliminadoEn as string | null), uidExterno: (a.uidExterno as string | null) ?? null } });
      }
    }
    // Los vínculos se quitan
    for (const v of r.vinculados) {
      const where = { id: v.id, usuarioId };
      if (v.modelo === 'tarea') await tx.tarea.updateMany({ where, data: { uidExterno: null } });
      else if (v.modelo === 'evento') await tx.evento.updateMany({ where, data: { uidExterno: null } });
      else await tx.eventoFijo.updateMany({ where, data: { uidExterno: null } });
    }
    // Materias creadas: solo si ya nada las usa
    for (const m of r.creados.materias) {
      const [t, e, k] = await Promise.all([
        tx.tarea.count({ where: { materiaId: m.id, eliminadoEn: null } }),
        tx.evento.count({ where: { materiaId: m.id, eliminadoEn: null } }),
        tx.eventoFijo.count({ where: { materiaId: m.id, eliminadoEn: null } }),
      ]);
      if (t + e + k === 0) await tx.materia.updateMany({ where: { id: m.id, usuarioId }, data: { eliminadoEn: ahora } });
    }
  }, { timeout: 30_000 });

  olvidarDisponibilidad(usuarioId);
  return {
    status: 200,
    cuerpo: { deshecha: true, borrados: r.creados.tareas.length + r.creados.eventos.length + r.creados.clases.length, restaurados: r.actualizados.length },
  };
}
