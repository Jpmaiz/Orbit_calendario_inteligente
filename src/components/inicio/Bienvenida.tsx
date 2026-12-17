'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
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
  /** 1 = avanza (entra desde la derecha) · -1 = vuelve (entra desde la izquierda) */
  const [direccion, establecerDireccion] = useState(1);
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

  if (carga.tipo === 'cargando') return <div role="status" className="space-y-5 py-2">
    <span className="sr-only">Preparando tu bienvenida…</span>
    <div aria-hidden="true" className="h-1.5 animate-pulse rounded-full bg-[#ECEFE7] motion-reduce:animate-none" />
    <div aria-hidden="true" className="h-8 w-3/4 animate-pulse rounded-lg bg-[#ECEFE7] motion-reduce:animate-none" />
    <div aria-hidden="true" className="h-16 animate-pulse rounded-[28px] bg-[#F6F7F2] motion-reduce:animate-none" />
    <div aria-hidden="true" className="h-16 animate-pulse rounded-[28px] bg-[#F6F7F2] motion-reduce:animate-none" />
  </div>;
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
    else { establecerDireccion(1); establecerPaso(indice + 1); }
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
    <div className="flex items-center gap-3 text-xs text-[#647168]">
      <ol aria-label="Progreso de bienvenida" className="flex flex-1 gap-1.5">
        {visibles.map((p, i) => <li key={p.id} aria-current={i === paso ? 'step' : undefined}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-[#E3E8DE]">
          <span aria-hidden="true" className="block h-full origin-left rounded-full bg-[#35695D] motion-safe:transition-transform motion-safe:duration-500 motion-safe:ease-[cubic-bezier(.2,0,0,1)]"
            style={{ transform: `scaleX(${i <= paso ? 1 : 0})` }} />
          <span className="sr-only">{p.texto}: {i < paso ? 'completada' : i === paso ? 'actual' : 'pendiente'}</span>
        </li>)}
      </ol>
      <span aria-hidden="true" className="shrink-0 tabular-nums">{paso + 1} de {visibles.length}</span>
      <button type="button" disabled={guardando || !enLinea} onClick={() => void guardar({ omitir: true })}
        className={boton + ' -mr-3 shrink-0 text-[#647168] hover:text-[#35695D]'}>Omitir</button>
    </div>
    <form onSubmit={enviar} aria-busy={guardando} className="space-y-6">
      <div key={pregunta.id} className="orbit-paso space-y-6" style={{ '--desde-x': direccion > 0 ? '20px' : '-20px' } as CSSProperties}>
      <header className="space-y-3">
        <h1 ref={titulo} tabIndex={-1} className="text-[26px] leading-tight font-semibold tracking-tight outline-none">{pregunta.texto}</h1>
        {pregunta.ayuda && <p className="text-sm leading-6 text-[#647168]">{pregunta.ayuda}</p>}
      </header>
      <PreguntaInicio key={pregunta.id} pregunta={pregunta} valor={valor}
        deshabilitado={guardando || autoAvance || (pregunta.tipo === 'una' && !enLinea)} onCambiar={seleccionar} />
      </div>
      {error && <p role="alert" className="rounded-xl border border-[#E3E8DE] bg-[#F6F7F2] p-3 text-sm leading-6 text-[#263D34]">{error}</p>}
      <NecesitasInternet />
      <div className="flex items-center justify-between gap-2 border-t border-[#E3E8DE] pt-4">
        <button type="button" disabled={guardando || paso === 0} className={boton + ' -ml-4 shrink-0 text-[#647168] hover:text-[#35695D]' + (paso === 0 ? ' invisible' : '')}
          onClick={() => { cancelarAvance(); establecerError(null); establecerDireccion(-1); establecerPaso((v) => Math.max(0, v - 1)); }}>Atrás</button>
        <div className="flex shrink-0 items-center gap-1">
          {!pregunta.obligatoria && <button type="button" disabled={guardando || !enLinea} onClick={() => avanzar(true)}
            className={boton + ' text-[#35695D] hover:bg-[#F1F5F0]'}>Saltar</button>}
          {pregunta.tipo !== 'una' && <button type="submit" disabled={guardando || !enLinea} className={principal}>
            {guardando ? 'Guardando…' : paso === visibles.length - 1 ? 'Listo' : 'Continuar'}
          </button>}
        </div>
      </div>
      <p role="status" aria-live="polite" className="text-sm text-[#647168]">{guardando ? 'Guardando tus preferencias…' : ''}</p>
    </form>
  </section>;
}
