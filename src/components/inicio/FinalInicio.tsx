'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useRouter } from 'next/navigation';
import ProveedorVocabulario from '../vocabulario/ProveedorVocabulario';
import { useCambiarModo } from '../vocabulario/useCambiarModo';
import BurbujaAvisos from '../pwa/BurbujaAvisos';
import NecesitasInternet from '../pwa/NecesitasInternet';
import { useEnLinea } from '../pwa/useEnLinea';
import type { Modo } from '@/lib/usuarios/modo';
import type { Paso } from '@/lib/usuarios/inicio';
import type { ResultadoInicio } from './inicioFrontend';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35695D] focus-visible:ring-offset-2';
const boton = 'inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ' + foco;
const principal = boton + ' bg-[#35695D] text-white hover:bg-[#2D5C51]';
const nombreModo = (modo: Modo) => modo === 'profesional' ? 'profesionales' : 'estudiantes';
const descripcion = (modo: Modo) => modo === 'profesional'
  ? 'Organiza tus proyectos, reuniones y plazos de trabajo.'
  : 'Organiza tus clases, tareas y exámenes.';

function IconoModo({ modo }: { modo: Modo }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
    {modo === 'profesional'
      ? <><rect x="3" y="7" width="18" height="13" rx="3" /><path d="M8 7V5.5A1.5 1.5 0 0 1 9.5 4h5A1.5 1.5 0 0 1 16 5.5V7M3 12.5c5.5 3 12.5 3 18 0M12 12v3" /></>
      : <path d="M12 6.5v13M3 5c3-1 6-1 9 1.5C15 4 18 4 21 5v13c-3-1-6-1-9 1.5C9 17 6 17 3 18Z" />}
  </svg>;
}

export default function FinalInicio({ resultado }: { resultado: ResultadoInicio }) {
  const [modo, establecerModo] = useState<Modo>(resultado.recomendacion.modo);
  const titulo = useRef<HTMLHeadingElement>(null);
  const cambioEnCurso = useRef(false);
  const montado = useRef(true);
  const { cambiar, cambiando, error } = useCambiarModo();
  const enLinea = useEnLinea();
  const router = useRouter();
  const recomendado = resultado.recomendacion.modo;
  const alternativo = recomendado === 'estudiante' ? 'profesional' : 'estudiante';
  // Los pasos del modo elegido (si el back no los manda por modo, los de la recomendación)
  const { primerPaso, otrosPasos } = resultado.pasos?.[modo] ?? resultado;

  useEffect(() => {
    montado.current = true;
    titulo.current?.focus();
    return () => { montado.current = false; };
  }, []);

  async function seleccionar(nuevo: Modo) {
    if (cambioEnCurso.current || !enLinea || nuevo === modo) return;
    cambioEnCurso.current = true;
    try {
      if (await cambiar(nuevo) && montado.current) establecerModo(nuevo);
    } finally { cambioEnCurso.current = false; }
  }

  function actuar(paso: Paso) {
    if (cambioEnCurso.current || cambiando || !enLinea) return;
    router.replace(paso.accion === 'importar_calendario' ? '/perfil#perfil-calendario' : '/dia/nueva');
  }

  return <ProveedorVocabulario modo={modo}>
    <section className="orbit-paso min-w-0 space-y-7 [overflow-wrap:anywhere]">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#647168]">Tu punto de partida</p>
        <h1 ref={titulo} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">
          {modo === recomendado ? 'Entendí esto' : 'Elegiste Orbit para ' + nombreModo(modo)}
        </h1>
        {resultado.resumen.length > 0 && <ul className="mt-4 space-y-2.5 text-sm leading-6 text-[#4C5A51]">
          {resultado.resumen.map((frase, i) => <li key={i} style={{ '--i': i } as CSSProperties} className="orbit-paso-item flex gap-2.5">
            <span aria-hidden="true" className="mt-[7px] h-2 w-2 shrink-0 rounded-full bg-[#9BC4A6]" /><span>{frase}</span>
          </li>)}
        </ul>}
      </div>
      <div role="group" aria-label="Elige tu modo de Orbit" className="grid min-w-0 gap-3">
        {([recomendado, alternativo] as Modo[]).map((opcion, i) => {
          const elegido = modo === opcion;
          const esRec = opcion === recomendado;
          return <button key={opcion} type="button" style={{ '--i': i + 2 } as CSSProperties}
            disabled={cambiando || !enLinea} aria-pressed={elegido} onClick={() => void seleccionar(opcion)}
            className={'orbit-paso-item relative min-w-0 overflow-hidden rounded-[28px] border p-5 text-left motion-safe:transition-[background-color,border-color,color,box-shadow] motion-safe:duration-300 active:scale-[.99] disabled:cursor-not-allowed disabled:opacity-60 ' + foco
              + (elegido ? ' border-[#234F45] bg-[#234F45] text-white shadow-[0_18px_40px_-22px_rgba(23,62,54,.8)]' : ' border-[#E3E8DE] bg-white text-[#263D34] hover:border-[#C9D6CB]')}>
            <span className="flex items-start justify-between gap-3">
              <span className={'grid h-11 w-11 shrink-0 place-items-center rounded-2xl ' + (elegido ? 'bg-white/10 text-[#C4DFB7]' : 'bg-[#E3EEE6] text-[#35695D]')}>
                <IconoModo modo={opcion} />
              </span>
              <span className={'rounded-full px-3 py-1 text-xs font-semibold ' + (esRec
                ? elegido ? 'bg-[#C4DFB7] text-[#173E36]' : 'bg-[#E3EEE6] text-[#35695D]'
                : elegido ? 'bg-white/10 text-[#D0DFD2]' : 'text-[#8A958D]')}>
                {esRec ? 'Recomendado para ti' : 'También puedes elegir'}
              </span>
            </span>
            <span className="mt-4 block text-lg font-semibold leading-snug">{esRec ? resultado.recomendacion.titulo : 'Orbit para ' + nombreModo(opcion)}</span>
            <span className={'mt-1 block text-sm leading-6 ' + (elegido ? 'text-[#D0DFD2]' : 'text-[#647168]')}>{esRec ? resultado.recomendacion.motivo : descripcion(opcion)}</span>
            {esRec && resultado.recomendacion.incluye.length > 0 && <span className={'mt-4 block space-y-2.5 border-t pt-4 text-sm leading-6 ' + (elegido ? 'border-white/15' : 'border-[#E3E8DE]')}>
              {resultado.recomendacion.incluye.map((texto, k) => <span key={k} className="flex gap-2.5">
                <span aria-hidden="true" className={'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full ' + (elegido ? 'bg-[#C4DFB7] text-[#173E36]' : 'bg-[#E3EEE6] text-[#35695D]')}>
                  <svg viewBox="0 0 24 24" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                </span>
                <span>{texto}</span>
              </span>)}
            </span>}
            <span className={'mt-4 flex items-center gap-2 text-sm font-semibold ' + (elegido ? 'text-[#C4DFB7]' : 'text-[#35695D]')}>
              {elegido ? <><svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9" /><path d="M8 12.5l2.7 2.7L16 10" /></svg>Seleccionado</>
                : 'Elegir este'}
            </span>
          </button>;
        })}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {cambiando ? 'Guardando tu modo.' : 'Modo elegido: Orbit para ' + nombreModo(modo) + '.'}
      </p>
      {error && <p role="alert" className="text-sm leading-6 text-[#263D34]">{error}</p>}
      <NecesitasInternet />
      <div className="orbit-paso-item space-y-3 border-t border-[#E3E8DE] pt-5 text-sm leading-6 text-[#647168]" style={{ '--i': 4 } as CSSProperties}>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-[#647168]">Tu primer paso</h2>
        <button type="button" disabled={cambiando || !enLinea} className={principal + ' min-h-14 w-full gap-2 rounded-2xl text-base'}
          onClick={() => actuar(primerPaso)}>{primerPaso.texto}
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14m-5-5 5 5-5 5" /></svg>
        </button>
        <ul className="space-y-1">{otrosPasos.map((p, i) => <li key={i}>
          <button type="button" disabled={cambiando || !enLinea} className={boton + ' -ml-4 text-left text-[#35695D] hover:bg-[#F1F5F0]'}
            onClick={() => actuar(p)}>{p.texto}</button>
        </li>)}
          <li><button type="button" disabled={cambiando} className={boton + ' -ml-4 text-[#647168] hover:bg-[#F1F5F0] hover:text-[#35695D]'}
            onClick={() => { if (!cambioEnCurso.current) router.replace('/dia'); }}>Ir a mi día</button></li>
        </ul>
      </div>
      {resultado.sugerirAvisos && <BurbujaAvisos />}
    </section>
  </ProveedorVocabulario>;
}
