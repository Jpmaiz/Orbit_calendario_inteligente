'use client';

import { useEffect, useRef, useState } from 'react';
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
    <section className="orbit-aparece min-w-0 space-y-6 [overflow-wrap:anywhere]">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#647168]">Tu punto de partida</p>
        <h1 ref={titulo} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">
          {modo === recomendado ? 'Entendí esto' : 'Elegiste Orbit para ' + nombreModo(modo)}
        </h1>
        <ul className="mt-4 space-y-3 text-sm leading-6 text-[#647168]">{resultado.resumen.map((frase, i) => <li key={i}>{frase}</li>)}</ul>
      </div>
      <div role="group" aria-label="Elige tu modo de Orbit" className="grid min-w-0 gap-3 sm:grid-cols-2">
        {([recomendado, alternativo] as Modo[]).map((opcion) => <button key={opcion} type="button"
          disabled={cambiando || !enLinea} aria-pressed={modo === opcion} onClick={() => void seleccionar(opcion)}
          className={'min-h-16 min-w-0 space-y-3 rounded-[28px] border p-4 text-left disabled:cursor-not-allowed disabled:opacity-50 ' + foco
            + (modo === opcion ? ' border-[#35695D] bg-[#E3EEE6]' : ' border-[#E3E8DE] bg-white')}>
          <span className="block text-xs font-semibold text-[#35695D]">{opcion === recomendado ? 'Recomendado' : 'También puedes elegir'}</span>
          <span className="block text-lg font-semibold leading-snug">{opcion === recomendado ? resultado.recomendacion.titulo : 'Orbit para ' + nombreModo(opcion)}</span>
          <span className="block text-sm leading-6 text-[#647168]">{opcion === recomendado ? resultado.recomendacion.motivo : descripcion(opcion)}</span>
          {opcion === recomendado && <span className="block space-y-2 text-sm leading-6">
            {resultado.recomendacion.incluye.map((texto, i) => <span key={i} className="flex gap-2">
              <span aria-hidden="true" className="text-[#35695D]">{'\u2713'}</span><span>{texto}</span>
            </span>)}
          </span>}
          {modo === opcion && <span className="block text-xs font-semibold text-[#35695D]">Seleccionado</span>}
        </button>)}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {cambiando ? 'Guardando tu modo.' : 'Modo elegido: Orbit para ' + nombreModo(modo) + '.'}
      </p>
      {error && <p role="alert" className="text-sm leading-6 text-[#263D34]">{error}</p>}
      <NecesitasInternet />
      <div className="space-y-3 text-sm leading-6 text-[#647168]">
        <h2 className="font-semibold text-[#263D34]">Tu primer paso</h2>
        <button type="button" disabled={cambiando || !enLinea} className={principal + ' min-h-14 w-full text-base'}
          onClick={() => actuar(primerPaso)}>{primerPaso.texto}</button>
        <ul className="space-y-2">{otrosPasos.map((p, i) => <li key={i}>
          <button type="button" disabled={cambiando || !enLinea} className={boton + ' text-left text-[#35695D] hover:bg-[#F1F5F0]'}
            onClick={() => actuar(p)}>{p.texto}</button>
        </li>)}</ul>
        <button type="button" disabled={cambiando} className={boton + ' text-[#35695D]'}
          onClick={() => { if (!cambioEnCurso.current) router.replace('/dia'); }}>Empezar</button>
      </div>
      {resultado.sugerirAvisos && <BurbujaAvisos />}
    </section>
  </ProveedorVocabulario>;
}
