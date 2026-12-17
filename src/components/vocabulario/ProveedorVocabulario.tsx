'use client';

import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { funcionesDe, VOCABULARIO, type Modo, type Vocabulario } from '@/lib/usuarios/modo';

/**
 * Orbit para profesionales (D30): palabras y funciones según el modo del usuario.
 * El layout del dashboard lee el modo en el servidor y lo pasa aquí, así no hay parpadeo ni fetch extra.
 *
 *   const { vocabulario: v, f, tipo, funciones, modo } = useVocabulario();
 *   v.materia · v.tareas · tipo('examen') · f.planificar · funciones.plazosHabiles …
 *
 * Fuera del proveedor (p. ej. /bienvenida) devuelve el modo estudiante.
 * Solo cambian las palabras: nunca los nombres internos (materiaId, 'examen', rutas) ni lo que escribió el usuario.
 */
export type Funciones = ReturnType<typeof funcionesDe>;

/** Frases del front que necesitan artículo o género (no caben en una palabra suelta del vocabulario). */
export function frasesDe(modo: Modo) {
  const p = modo === 'profesional';
  return {
    estudio: p ? 'enfoque' : 'estudio',
    Estudio: p ? 'Enfoque' : 'Estudio',
    planificar: p ? 'Planificar enfoque' : 'Planificar estudio',
    verPlan: p ? 'Ver plan de enfoque' : 'Ver plan de estudio',
    sumar: p ? 'Sumar enfoque' : 'Sumar estudio',
    unRato: p ? 'un bloque de enfoque' : 'un rato de estudio',
    laTarea: p ? 'el pendiente' : 'la tarea',
    LaTarea: p ? 'El pendiente' : 'La tarea',
    tuTarea: p ? 'Tu pendiente' : 'Tu tarea',
    nuevaTarea: p ? 'Nuevo pendiente' : 'Nueva tarea',
    laMateria: p ? 'el proyecto' : 'la materia',
    estaMateria: p ? 'este proyecto' : 'esta materia',
    unaMateria: p ? 'un proyecto' : 'una materia',
    sinMateria: p ? 'Sin proyecto' : 'Sin materia',
    materiaNueva: p ? 'Proyecto nuevo' : 'Materia nueva',
    laClase: p ? 'el compromiso' : 'la clase',
    sinClase: p ? 'Sin compromiso' : 'Sin clase',
    noHayClase: p ? 'No hay compromiso' : 'No hay clase',
    elSemestre: p ? 'el período' : 'el semestre',
    tuSemestre: p ? 'tu período' : 'tu semestre',
    proximoExamen: p ? 'Próxima fecha importante' : 'Próximo examen',
    antesDeEstudiar: p ? 'Antes de un bloque de enfoque' : 'Antes de estudiar',
    clasesYCompromisos: p ? 'compromisos' : 'clases y compromisos',
    soloEsta: p ? 'Solo esta vez' : 'Solo esta clase',
    otraAula: p ? 'Otro lugar' : 'Otra aula',
    lasDemas: p ? 'los demás días' : 'las demás clases',
    todasLasClases: p ? 'Todas las veces' : 'Todas las clases',
    tocaUna: p ? 'toca uno para verlo' : 'toca una para verla',
    semestreDeLasClases: p ? 'Período del horario' : 'Semestre de las clases',
    materiaSeleccionada: p ? 'Proyecto elegido' : 'Materia seleccionada',
    nombreMateriaNueva: p ? 'Nombre del proyecto nuevo' : 'Nombre de la materia nueva',
    vacioNotasMateria: p ? 'Contactos, temas, qué llevar siempre…' : 'Docente, temas del curso, qué llevar siempre…',
  };
}
export type Frases = ReturnType<typeof frasesDe>;

export type ValorVocabulario = {
  modo: Modo; vocabulario: Vocabulario; funciones: Funciones; f: Frases;
  /** Nombre visible de un tipo de actividad (tareas.tipo): 'examen' → «Examen» o «Fecha importante». */
  tipo: (tipo: string) => string;
};

const valorDe = (modo: Modo): ValorVocabulario => {
  const tipos: Record<string, string> = VOCABULARIO[modo].tipos;
  return { modo, vocabulario: VOCABULARIO[modo], funciones: funcionesDe(modo), f: frasesDe(modo), tipo: (t) => tipos[t] ?? t };
};
const ContextoVocabulario = createContext<ValorVocabulario>(valorDe('estudiante'));

export function useVocabulario(): ValorVocabulario {
  return useContext(ContextoVocabulario);
}

export default function ProveedorVocabulario({ modo, children }: { modo: Modo; children: ReactNode }) {
  const valor = useMemo(() => valorDe(modo), [modo]);
  return <ContextoVocabulario.Provider value={valor}>{children}</ContextoVocabulario.Provider>;
}
