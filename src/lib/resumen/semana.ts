/**
 * Resumen de la semana (D32): lo que vence, cuánto falta planificar, cuánto tiempo libre queda y sugerencias
 * con su acción ("Planificar", "Ver mi semana"). Lo decide el sistema con reglas, sin IA: cada sugerencia se puede
 * explicar con números. Se muestra en la sección Orbit. Código puro: scripts/probar-resumen.ts.
 */
import { VOCABULARIO, type Modo } from '@/lib/usuarios/modo';
import { claveDia, diaLocal } from '@/lib/plan/huecos';

export type TareaSemana = {
  id: string; titulo: string; tipo: string; estado: string; fechaLimite: Date | string;
  estimado: { horas: number } | null; plan: { minutos: number } | null;
  materia: { nombre: string; color?: string | null } | null;
};
/** Tiempo libre real de un día del rango (ya descontados clases, eventos, bloques y el tope diario). */
export type DiaLibre = { dia: string; diaSemana: number; libresMin: number };

export type Accion =
  | { tipo: 'planificar'; tareaId: string }
  | { tipo: 'ver_semana' | 'subir_horario' | 'agregar_compromiso' | 'agregar' };
export type Sugerencia = { id: string; texto: string; boton: string; accion: Accion };

export type EntradaResumen = {
  ahora: Date;
  zona: string;
  modo: Modo;
  /** Inicio y fin del rango: de ahora al lunes siguiente (o la semana que viene entera, si es domingo) */
  inicio: Date;
  fin: Date;
  tareas: TareaSemana[];
  dias: DiaLibre[];
  tieneHorario: boolean;
  semanaPasada: { horas: number; top: string | null };
};

const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const DIAS_CORTOS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const SEMANA_MS = 7 * 86_400_000;
const MAX_SUGERENCIAS = 4;

const medias = (h: number) => Math.round(h * 2) / 2;
export const horasTexto = (h: number) => `~${String(medias(h)).replace('.', ',')} h`;
const abierta = (t: TareaSemana) => t.estado === 'pendiente' || t.estado === 'en_proceso';
const fecha = (t: TareaSemana) => new Date(t.fechaLimite);
/** Horas que todavía no tienen bloques (lo estimado menos lo ya planificado). */
export const faltaDe = (t: TareaSemana) => Math.max(0, (t.estimado?.horas ?? 0) - (t.plan?.minutos ?? 0) / 60);

/** "hoy", "mañana" o "el miércoles" (en la zona del usuario). */
function cuando(f: Date, ahora: Date, zona: string): string {
  const d = diaLocal(f, zona), h = diaLocal(ahora, zona);
  const dif = Math.round((Date.UTC(d.y, d.m - 1, d.d) - Date.UTC(h.y, h.m - 1, h.d)) / 86_400_000);
  if (dif === 0) return 'hoy';
  if (dif === 1) return 'mañana';
  return `el ${DIAS[d.diaSemana - 1]}${dif >= 7 ? ` ${d.d}` : ''}`;
}

export function armarResumen(e: EntradaResumen) {
  const voc = VOCABULARIO[e.modo];
  const tareasMin = voc.tareas.toLowerCase();
  const abiertas = e.tareas.filter(abierta);
  const enRango = (t: TareaSemana, ini: Date, fin: Date) => fecha(t) >= ini && fecha(t) < fin;
  const estaSemana = abiertas.filter((t) => enRango(t, e.inicio, e.fin)).sort((a, b) => +fecha(a) - +fecha(b));
  const proxima = abiertas.filter((t) => enRango(t, e.fin, new Date(e.fin.getTime() + SEMANA_MS)));

  const porPlanificar = estaSemana.reduce((s, t) => s + faltaDe(t), 0);
  const libres = e.dias.reduce((s, d) => s + d.libresMin, 0) / 60;
  const cargaProxima = proxima.reduce((s, t) => s + (t.estimado?.horas ?? 0), 0);

  const sugerencias: Sugerencia[] = [];
  const usadas = new Set<string>();
  const agregar = (s: Sugerencia, tareaId?: string) => {
    if (tareaId) usadas.add(tareaId);
    sugerencias.push(s);
  };
  const planificar = (t: TareaSemana) => ({ tipo: 'planificar' as const, tareaId: t.id });

  // 1. Lo que vence esta semana y no tiene plan (o le falta bastante)
  for (const t of estaSemana) {
    if (sugerencias.length >= 2) break;
    const falta = faltaDe(t);
    if (falta < 0.5) continue;
    const sinPlan = !t.plan || t.plan.minutos === 0;
    agregar({
      id: `plan:${t.id}`,
      texto: sinPlan
        ? `«${t.titulo}» vence ${cuando(fecha(t), e.ahora, e.zona)} y todavía no tiene plan (${horasTexto(falta)}).`
        : `A «${t.titulo}» le faltan ${horasTexto(falta)} de plan y vence ${cuando(fecha(t), e.ahora, e.zona)}.`,
      boton: 'Planificar',
      accion: planificar(t),
    }, t.id);
  }

  // 2. ¿Alcanza el tiempo libre para lo que falta planificar?
  if (porPlanificar >= 1 && porPlanificar > libres + 0.5) {
    agregar({
      id: 'no_alcanza',
      texto: `Esta semana no alcanza: tienes ${horasTexto(libres)} libres y ${horasTexto(porPlanificar)} por planificar. Empieza por lo que vence primero y busca un rato extra.`,
      boton: 'Ver mi semana',
      accion: { tipo: 'ver_semana' },
    });
  } else if (porPlanificar >= 1 && porPlanificar >= libres * 0.8) {
    agregar({
      id: 'justa',
      texto: `Semana justa: ${horasTexto(porPlanificar)} por planificar y ${horasTexto(libres)} libres. Mejor no dejarlo para el final.`,
      boton: 'Ver mi semana',
      accion: { tipo: 'ver_semana' },
    });
  }

  // 3. La próxima semana viene pesada: adelantar lo más grande
  const grande = (ts: TareaSemana[]) => ts.filter((t) => !usadas.has(t.id) && faltaDe(t) >= 1).sort((a, b) => faltaDe(b) - faltaDe(a))[0];
  if (cargaProxima >= 6 && cargaProxima > porPlanificar) {
    const t = grande(proxima);
    if (t) {
      agregar({
        id: `adelantar:${t.id}`,
        texto: `La próxima semana viene pesada (${horasTexto(cargaProxima)} en ${proxima.length} ${proxima.length === 1 ? voc.tarea.toLowerCase() : tareasMin}). Adelanta «${t.titulo}» esta semana.`,
        boton: 'Planificar',
        accion: planificar(t),
      }, t.id);
    }
  }

  // 4. El día más libre, para avanzar lo más grande que quede
  const masLibre = [...e.dias].sort((a, b) => b.libresMin - a.libresMin)[0];
  if (masLibre && masLibre.libresMin >= 120) {
    const t = grande([...estaSemana, ...proxima]);
    if (t) {
      const esHoy = masLibre.dia === claveDia(diaLocal(e.ahora, e.zona));
      const nombre = esHoy ? 'Hoy' : `El ${DIAS[masLibre.diaSemana - 1]}`;
      agregar({
        id: `dia_libre:${masLibre.dia}`,
        texto: `${nombre} es tu día más libre (${horasTexto(masLibre.libresMin / 60)}): buen momento para avanzar «${t.titulo}».`,
        boton: 'Planificar',
        accion: planificar(t),
      }, t.id);
    }
  }

  // 5. Sin horario: Orbit no sabe cuándo está ocupado
  if (!e.tieneHorario) {
    agregar(e.modo === 'profesional'
      ? { id: 'sin_horario', texto: 'Agrega tu horario de trabajo para que Orbit no te proponga nada encima.', boton: 'Agregar horario', accion: { tipo: 'agregar_compromiso' } }
      : { id: 'sin_horario', texto: 'Sube tu horario para que Orbit sepa cuándo tienes clases.', boton: 'Subir horario', accion: { tipo: 'subir_horario' } });
  }

  // 6. Nada por delante
  if (!abiertas.some((t) => fecha(t) >= e.inicio)) {
    agregar({
      id: 'vacio',
      texto: `No tienes ${tareasMin} por delante. Cuéntale a Orbit lo que tienes esta semana.`,
      boton: 'Agregar',
      accion: { tipo: 'agregar' },
    });
  }

  const domingo = diaLocal(e.ahora, e.zona).diaSemana === 7;
  const lunes = diaLocal(e.ahora, e.zona).diaSemana === 1;
  const n = estaSemana.length;
  const cual = domingo ? 'La semana que viene' : 'Esta semana';
  const frase = n === 0
    ? `${cual} no vence nada. Tienes ${horasTexto(libres)} libres.`
    : `${cual} ${n === 1 ? `vence 1 ${voc.tarea.toLowerCase()}` : `vencen ${n} ${tareasMin}`}: `
      + `${horasTexto(porPlanificar)} por planificar y ${horasTexto(libres)} libres.`;

  return {
    titulo: domingo ? 'Tu próxima semana' : lunes ? 'Tu semana' : 'Lo que queda de tu semana',
    /** Lunes y domingo: mostrarlo arriba en "Tu día" (los demás días queda en "Semana") */
    destacar: lunes || domingo,
    frase,
    semanaPasada: e.semanaPasada.horas >= 0.5
      ? `La semana pasada le diste ${horasTexto(e.semanaPasada.horas)} a tus ${voc.bloques.toLowerCase()}${e.semanaPasada.top ? `, sobre todo a ${e.semanaPasada.top}` : ''}.`
      : null,
    cifras: {
      vencen: n,
      porPlanificarHoras: medias(porPlanificar),
      libresHoras: medias(libres),
      semanaPasadaHoras: medias(e.semanaPasada.horas),
    },
    vencen: estaSemana.slice(0, 6).map((t) => {
      const d = diaLocal(fecha(t), e.zona);
      return {
        id: t.id, titulo: t.titulo, tipo: t.tipo, fechaLimite: fecha(t).toISOString(),
        dia: `${DIAS_CORTOS[d.diaSemana - 1]} ${d.d}`,
        materia: t.materia ? { nombre: t.materia.nombre, color: t.materia.color ?? null } : null,
        faltanHoras: medias(faltaDe(t)),
        conPlan: (t.plan?.minutos ?? 0) > 0,
      };
    }),
    sugerencias: sugerencias.slice(0, MAX_SUGERENCIAS),
  };
}
