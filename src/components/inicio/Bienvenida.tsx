'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { validarRespuestas } from '@/lib/usuarios/inicio';
import PreguntaInicio from './PreguntaInicio';
import {
  leerInicio, leerResultadoInicio, limpiarCondicionales, mensajeInicio, preguntasVisibles, sinRespuesta, valorPregunta,
  type DatosInicio, type ResultadoInicio,
} from './inicioFrontend';
import NecesitasInternet from '../pwa/NecesitasInternet';
import { useEnLinea } from '../pwa/useEnLinea';
import { mensajeError } from '../pwa/errorRed';
import FinalInicio from './FinalInicio';
import ArmandoInicio from './ArmandoInicio';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const boton = 'inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ' + foco;
const principal = boton + ' bg-[#35695D] text-white hover:bg-[#2D5C51]';
type Carga = { tipo: 'cargando' } | { tipo: 'error'; mensaje: string } | { tipo: 'lista'; datos: DatosInicio };

/** Cuestionario real; las acciones finales reutilizan la integración de JP. */
export default function Bienvenida() {
  const router = useRouter();
  const enLinea = useEnLinea();
  const [carga, establecerCarga] = useState<Carga>({ tipo: 'cargando' });
  const [revision, establecerRevision] = useState(0);
  const [respuestas, establecerRespuestas] = useState<Record<string, unknown>>({});
  const [paso, establecerPaso] = useState(0);
  const [guardando, establecerGuardando] = useState(false);
  const [error, establecerError] = useState<string | null>(null);
  const [resultado, establecerResultado] = useState<ResultadoInicio | null>(null);
  const [guardadoSinResumen, establecerGuardadoSinResumen] = useState(false);
  const [armado, establecerArmado] = useState(false);
  const [autoAvance, establecerAutoAvance] = useState(false);
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const respuestasActuales = useRef(respuestas);
  const titulo = useRef<HTMLHeadingElement>(null);
  const enCurso = useRef(false);
  const solicitud = useRef<AbortController | null>(null);

  useEffect(() => {
    const controlador = new AbortController();
    void (async () => {
      try {
        const respuesta = await fetch('/api/perfil/inicio', { cache: 'no-store', signal: controlador.signal });
        const datos: unknown = await respuesta.json().catch(() => null);
        if (!respuesta.ok) throw new Error(mensajeInicio(datos, 'No se pudieron cargar las preguntas.'));
        const inicio = leerInicio(datos);
        if (controlador.signal.aborted) return;
        respuestasActuales.current = inicio.respuestas;
        establecerRespuestas(inicio.respuestas);
        establecerCarga({ tipo: 'lista', datos: inicio });
      } catch (fallo) {
        if (!controlador.signal.aborted) establecerCarga({ tipo: 'error', mensaje: mensajeError(fallo, 'No se pudieron cargar las preguntas.') });
      }
    })();
    return () => controlador.abort();
  }, [revision]);

  useEffect(() => () => {
    solicitud.current?.abort();
    if (temporizador.current !== null) clearTimeout(temporizador.current);
  }, []);

  function cancelarAvance() {
    if (temporizador.current !== null) clearTimeout(temporizador.current);
    temporizador.current = null;
    establecerAutoAvance(false);
  }
  useEffect(() => { titulo.current?.focus(); }, [paso, resultado, carga.tipo]);

  async function guardar(body: { respuestas: Record<string, unknown> } | { omitir: true }) {
    if (enCurso.current || !enLinea || guardadoSinResumen) return;
    cancelarAvance();
    enCurso.current = true;
    establecerGuardando(true);
    establecerError(null);
    const controlador = new AbortController();
    solicitud.current = controlador;
    try {
      const respuesta = await fetch('/api/perfil/inicio', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: controlador.signal,
      });
      const datos: unknown = await respuesta.json().catch(() => null);
      if (controlador.signal.aborted) return;
      if (!respuesta.ok) {
        establecerError(mensajeInicio(datos, 'No se pudieron guardar las respuestas. Intenta de nuevo.'));
        return;
      }
      // Un 200 confirma la escritura: no volver a enviar si el resumen no se puede interpretar.
      establecerGuardadoSinResumen(true);
      if ('omitir' in body) {
        if (typeof datos !== 'object' || datos === null || !('inicioListo' in datos) || datos.inicioListo !== true) {
          throw new Error('No se pudo leer la confirmación. Vuelve a tu día para revisar tu inicio.');
        }
        router.replace('/dia');
        router.refresh();
      } else {
        establecerResultado(leerResultadoInicio(datos));
        router.refresh();
      }
    } catch (fallo) {
      if (!controlador.signal.aborted) establecerError(mensajeError(fallo, 'No se pudieron guardar las respuestas. Intenta de nuevo.'));
    } finally {
      enCurso.current = false;
      if (!controlador.signal.aborted) establecerGuardando(false);
    }
  }

  if (carga.tipo === 'cargando') return <p role="status" className="py-12 text-center text-sm text-[#647168]">Preparando tu bienvenida…</p>;
  if (carga.tipo === 'error') return <section className="space-y-4">
    <h1 ref={titulo} tabIndex={-1} className="text-2xl font-semibold outline-none">Vamos a intentarlo otra vez</h1>
    <p role="alert" className="text-sm leading-6 text-[#647168]">{carga.mensaje}</p>
    <NecesitasInternet />
    <button type="button" disabled={!enLinea} className={principal} onClick={() => {
      establecerCarga({ tipo: 'cargando' }); establecerRevision((v) => v + 1);
    }}>Volver a cargar</button>
    <Link href="/dia" className={boton + ' text-[#35695D]'}>Volver a mi día</Link>
  </section>;

  if (resultado) return armado ? <FinalInicio resultado={resultado} />
    : <ArmandoInicio resumen={resultado.resumen} onTerminar={() => establecerArmado(true)} />;

  if (carga.datos.inicioListo || guardadoSinResumen) return <section className="space-y-4">
    <h1 ref={titulo} tabIndex={-1} className="text-2xl font-semibold outline-none">Tu inicio está guardado</h1>
    {error && <p role="alert" className="text-sm leading-6 text-[#647168]">{error}</p>}
    <Link href="/dia" className={principal}>Volver a mi día</Link>
  </section>;

  const visibles = preguntasVisibles(carga.datos.preguntas, respuestas);
  const pregunta = visibles[paso];
  if (!pregunta) return <p role="alert">No se pudo leer la siguiente pregunta. Vuelve a cargar la página.</p>;
  const valor = valorPregunta(pregunta, respuestas);

  function avanzar(saltar: boolean, actuales = respuestasActuales.current) {
    cancelarAvance();
    if (enCurso.current || carga.tipo !== 'lista' || !pregunta) return;
    const valorActual = valorPregunta(pregunta, actuales);
    let nuevas = saltar ? sinRespuesta(actuales, pregunta) : { ...actuales };
    if (!saltar) {
      if (pregunta.tipo === 'rango_horas' && typeof valorActual === 'object' && valorActual !== null) Object.assign(nuevas, valorActual);
      else if (valorActual !== undefined && valorActual !== null) nuevas[pregunta.id] = valorActual;
    }
    nuevas = limpiarCondicionales(carga.datos.preguntas, nuevas);
    const validacion = validarRespuestas(nuevas);
    if (!validacion.ok) { establecerError(validacion.error); return; }
    establecerError(null);
    respuestasActuales.current = nuevas;
    establecerRespuestas(nuevas);
    const siguientes = preguntasVisibles(carga.datos.preguntas, nuevas);
    const indice = siguientes.findIndex((p) => p.id === pregunta.id);
    if (indice === siguientes.length - 1) void guardar({ respuestas: { ...validacion.valor } });
    else establecerPaso(indice + 1);
  }

  function seleccionar(nuevo: unknown) {
    if (!pregunta || carga.tipo !== 'lista' || enCurso.current || temporizador.current !== null) return;
    establecerError(null);
    const actuales = respuestasActuales.current;
    const nuevas = limpiarCondicionales(carga.datos.preguntas,
      pregunta.tipo === 'rango_horas' && typeof nuevo === 'object' && nuevo !== null
        ? { ...actuales, ...nuevo } : { ...actuales, [pregunta.id]: nuevo });
    respuestasActuales.current = nuevas;
    establecerRespuestas(nuevas);
    if (pregunta.tipo === 'una') {
      establecerAutoAvance(true);
      temporizador.current = setTimeout(() => {
        temporizador.current = null;
        avanzar(false, nuevas);
      }, 250);
    }
  }

  function enviar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    avanzar(false);
  }

  return <section className="space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#647168]">
      <ol aria-label="Progreso de bienvenida" className="flex flex-wrap gap-2">
        {visibles.map((p, i) => <li key={p.id} aria-current={i === paso ? 'step' : undefined}
          className={'h-2.5 w-2.5 rounded-full ' + (i <= paso ? 'bg-[#35695D]' : 'bg-[#E3E8DE]')}>
          <span className="sr-only">{p.texto}: {i < paso ? 'completada' : i === paso ? 'actual' : 'pendiente'}</span>
        </li>)}
      </ol>
      <button type="button" disabled={guardando || !enLinea} onClick={() => void guardar({ omitir: true })}
        className={boton + ' text-[#35695D] underline underline-offset-4'}>Omitir todo</button>
    </div>
    <form onSubmit={enviar} aria-busy={guardando} className="space-y-6">
      <header className="space-y-3">
        <h1 ref={titulo} tabIndex={-1} className="text-[26px] leading-tight font-semibold tracking-tight outline-none">{pregunta.texto}</h1>
        {pregunta.ayuda && <p className="text-sm leading-6 text-[#647168]">{pregunta.ayuda}</p>}
      </header>
      <PreguntaInicio key={pregunta.id} pregunta={pregunta} valor={valor}
        deshabilitado={guardando || autoAvance || (pregunta.tipo === 'una' && !enLinea)} onCambiar={seleccionar} />
      {error && <p role="alert" className="rounded-xl border border-[#E3E8DE] bg-[#F6F7F2] p-3 text-sm leading-6 text-[#263D34]">{error}</p>}
      <NecesitasInternet />
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E3E8DE] pt-4">
        <button type="button" disabled={guardando || paso === 0} className={boton + ' text-[#647168]'}
          onClick={() => { cancelarAvance(); establecerError(null); establecerPaso((v) => Math.max(0, v - 1)); }}>Atrás</button>
        <div className="flex flex-wrap gap-2">
          {!pregunta.obligatoria && <button type="button" disabled={guardando || !enLinea} onClick={() => avanzar(true)}
            className={boton + ' text-[#35695D] underline underline-offset-4'}>Saltar</button>}
          {pregunta.tipo !== 'una' && <button type="submit" disabled={guardando || !enLinea} className={principal}>
            {guardando ? 'Guardando…' : paso === visibles.length - 1 ? 'Guardar respuestas' : 'Continuar'}
          </button>}
        </div>
      </div>
      <p role="status" aria-live="polite" className="text-sm text-[#647168]">{guardando ? 'Guardando tus preferencias…' : ''}</p>
    </form>
  </section>;
}
