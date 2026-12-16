/**
 * Llamada a la IA al importar (D27). Si falla o tarda más de 15 s, se sigue solo con las reglas.
 * La pregunta y la validación de la respuesta están en ./iaPregunta.ts.
 */
import { ia } from '@/lib/ia';
import type { MateriaUsuario } from '@/lib/borrador/enriquecer';
import type { Candidato } from './clasificar';
import type { LecturaIA } from './vista';
import { CONFIG_IA_IMPORTAR, consultaDe, leerRespuesta, promptClasificar } from './iaPregunta';

/** Una llamada; si la IA falla o tarda, se sigue solo con las reglas (null). */
export async function clasificarConIA(candidatos: Candidato[], materias: MateriaUsuario[]): Promise<Map<number, LecturaIA> | null> {
  if (candidatos.length === 0) return new Map();
  const consultas = candidatos.slice(0, CONFIG_IA_IMPORTAR.maxEventos).map(consultaDe);
  let reloj: ReturnType<typeof setTimeout> | undefined;
  try {
    const crudo = await Promise.race([
      ia.jsonDeTexto(promptClasificar(consultas, materias.map((m) => m.nombre))),
      new Promise<null>((r) => { reloj = setTimeout(() => r(null), CONFIG_IA_IMPORTAR.esperaMs); }),
    ]);
    if (!crudo) return null;
    return leerRespuesta(crudo, new Set(consultas.map((c) => c.i)), materias);
  } catch (error) {
    console.error('Importar: la IA no respondió, sigo con reglas:', error);
    return null;
  } finally {
    clearTimeout(reloj);
  }
}
