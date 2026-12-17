import { validarRespuestas, type Aplicacion, type Pregunta } from '@/lib/usuarios/inicio';

export type DatosInicio = {
  inicioListo: boolean;
  preguntas: Pregunta[];
  respuestas: Record<string, unknown>;
};
export type ResultadoInicio = Pick<Aplicacion, 'resumen' | 'recomendacion' | 'primerPaso' | 'otrosPasos' | 'sugerirAvisos'>
  & { pasos?: Aplicacion['pasos'] };
const objeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const textos = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

export function leerInicio(valor: unknown): DatosInicio {
  if (!objeto(valor) || typeof valor.inicioListo !== 'boolean' || !Array.isArray(valor.preguntas)
    || (!valor.inicioListo && valor.preguntas.length === 0)) throw new Error('No se pudieron leer las preguntas de Orbit.');
  const ids = new Set<string>();
  for (const p of valor.preguntas) {
    if (!objeto(p) || typeof p.id !== 'string' || ids.has(p.id) || typeof p.texto !== 'string'
      || !['dedicacion', 'area', 'rindeMejor', 'cuestaMas', 'horario', 'horasDia', 'diasLibres', 'dificultades'].includes(p.id)
      || (p.ayuda !== null && typeof p.ayuda !== 'string')
      || !['una', 'varias', 'rango_horas', 'dias'].includes(String(p.tipo))
      || typeof p.obligatoria !== 'boolean' || !Array.isArray(p.opciones)
      || (p.soloSi !== null && (!textos(p.soloSi) || !p.soloSi.every((v) => ['estudio', 'trabajo', 'ambos'].includes(v))))) {
      throw new Error('La respuesta de preguntas no es válida.');
    }
    ids.add(p.id);
    for (const o of p.opciones) {
      if (!objeto(o) || (typeof o.valor !== 'string' && typeof o.valor !== 'number') || typeof o.texto !== 'string'
        || (o.corto !== undefined && typeof o.corto !== 'string')) throw new Error('Una opción de las preguntas no es válida.');
    }
  }
  const previas = validarRespuestas(valor.respuestas);
  return { inicioListo: valor.inicioListo, preguntas: valor.preguntas as Pregunta[],
    respuestas: previas.ok ? { ...previas.valor } : {} };
}

export function leerResultadoInicio(valor: unknown): ResultadoInicio {
  if (!objeto(valor) || !textos(valor.resumen) || typeof valor.sugerirAvisos !== 'boolean'
    || !objeto(valor.recomendacion) || !['estudiante', 'profesional'].includes(String(valor.recomendacion.modo))
    || typeof valor.recomendacion.titulo !== 'string' || typeof valor.recomendacion.motivo !== 'string'
    || !textos(valor.recomendacion.incluye) || !Array.isArray(valor.otrosPasos)) {
    throw new Error('Las respuestas se guardaron, pero no se pudo leer el resumen. Vuelve a tu día para continuar.');
  }
  const porModo = objeto(valor.pasos) ? [valor.pasos.estudiante, valor.pasos.profesional] : [];
  if (porModo.some((m) => !objeto(m) || !Array.isArray(m.otrosPasos))) delete valor.pasos;
  const extra = objeto(valor.pasos) ? porModo.flatMap((m) => [(m as Record<string, unknown>).primerPaso, ...((m as Record<string, unknown>).otrosPasos as unknown[])]) : [];
  for (const paso of [valor.primerPaso, ...valor.otrosPasos, ...extra]) {
    if (!objeto(paso) || typeof paso.texto !== 'string'
      || !['subir_horario', 'importar_calendario', 'agregar', 'agregar_compromiso'].includes(String(paso.accion))) {
      throw new Error('Las respuestas se guardaron, pero no se pudo leer el siguiente paso. Vuelve a tu día para continuar.');
    }
  }
  return valor as ResultadoInicio;
}

export function preguntasVisibles(preguntas: Pregunta[], respuestas: Record<string, unknown>) {
  return preguntas.filter((p) => !p.soloSi || p.soloSi.some((d) => d === respuestas.dedicacion));
}

/** Saltar quita la respuesta, también los dos extremos del rango horario. */
export function sinRespuesta(respuestas: Record<string, unknown>, pregunta: Pregunta) {
  const nuevas = { ...respuestas };
  for (const clave of pregunta.id === 'horario' ? ['desde', 'hasta'] : [pregunta.id]) delete nuevas[clave];
  return nuevas;
}

export function limpiarCondicionales(preguntas: Pregunta[], respuestas: Record<string, unknown>) {
  let nuevas = { ...respuestas };
  for (const p of preguntas) {
    if (p.soloSi && !p.soloSi.some((d) => d === nuevas.dedicacion)) nuevas = sinRespuesta(nuevas, p);
  }
  return nuevas;
}

export function valorPregunta(pregunta: Pregunta, respuestas: Record<string, unknown>): unknown {
  if (pregunta.id === 'horario') {
    const defecto = objeto(pregunta.porDefecto) ? pregunta.porDefecto : {};
    return { desde: respuestas.desde ?? defecto.desde ?? '', hasta: respuestas.hasta ?? defecto.hasta ?? '' };
  }
  return respuestas[pregunta.id] ?? pregunta.porDefecto;
}

export function mensajeInicio(datos: unknown, alternativa: string): string {
  return objeto(datos) && typeof datos.error === 'string' ? datos.error : alternativa;
}
