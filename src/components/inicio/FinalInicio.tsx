'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import ProveedorVocabulario from '../vocabulario/ProveedorVocabulario';
import { useCambiarModo } from '../vocabulario/useCambiarModo';
import ProveedorPeriodos from '../periodos/ProveedorPeriodos';
import CapturaRapida from '../ia/CapturaRapida';
import ImportarCalendario from '../importar/ImportarCalendario';
import { abrirImportar } from '../importar/contratoImportar';
import FijoSemanal from '../perfil/FijoSemanal';
import BurbujaAvisos from '../pwa/BurbujaAvisos';
import NecesitasInternet from '../pwa/NecesitasInternet';
import { useEnLinea } from '../pwa/useEnLinea';
import type { Modo } from '@/lib/usuarios/modo';
import type { Paso } from '@/lib/usuarios/inicio';
import type { ResultadoInicio } from './inicioFrontend';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const boton = 'inline-flex min-h-11 items-center justify-center rounded-xl px-4 py-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ' + foco;
const principal = boton + ' bg-[#35695D] text-white hover:bg-[#2D5C51]';

function CapturaInicio({ onCerrar }: { onCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const id = useId();
  const [ocupado, establecerOcupado] = useState(false);
  useEffect(() => { dialogo.current?.showModal(); }, []);
  return <ProveedorPeriodos>
    <dialog ref={dialogo} aria-labelledby={id} onClose={onCerrar}
      onCancel={(e) => { if (ocupado) e.preventDefault(); }}
      onClick={(e) => { if (e.target === e.currentTarget && !ocupado) dialogo.current?.close(); }}
      className="orbit-hoja fixed inset-0 m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%_-_2rem)] max-w-2xl overflow-y-auto rounded-3xl border border-[#E3E8DE] bg-[#F6F7F2] p-5 text-[#263D34] shadow-xl backdrop:bg-[#142E27]/35 sm:p-6">
      <div className="mb-4 flex justify-end">
        <button type="button" disabled={ocupado} onClick={() => dialogo.current?.close()}
          className={boton + ' text-[#647168]'}>Cerrar</button>
      </div>
      <CapturaRapida tituloId={id} onOcupadoChange={establecerOcupado} onCerrar={() => dialogo.current?.close()} />
    </dialog>
  </ProveedorPeriodos>;
}

/** Acciones reales del resultado; el proveedor y el hook de modo pertenecen a JP. */
export default function FinalInicio({ resultado }: { resultado: ResultadoInicio }) {
  const [modo, establecerModo] = useState<Modo>(resultado.recomendacion.modo);
  const [captura, establecerCaptura] = useState(false);
  const [fijo, establecerFijo] = useState(false);
  const titulo = useRef<HTMLHeadingElement>(null);
  const compromiso = useRef<HTMLElement>(null);
  const cambioEnCurso = useRef(false);
  const montado = useRef(true);
  const { cambiar, cambiando, error } = useCambiarModo();
  const enLinea = useEnLinea();
  const router = useRouter();
  const otroModo = modo === 'estudiante' ? 'profesional' : 'estudiante';
  const recomendado = resultado.recomendacion.modo;
  const esRecomendado = modo === recomendado;
  // Los pasos del modo elegido (si el back no los manda por modo, los de la recomendación)
  const { primerPaso, otrosPasos } = resultado.pasos?.[modo] ?? resultado;
  const nombreModo = (m: Modo) => (m === 'profesional' ? 'profesionales' : 'estudiantes');

  useEffect(() => {
    montado.current = true;
    titulo.current?.focus();
    return () => { montado.current = false; };
  }, []);
  useEffect(() => { if (fijo) compromiso.current?.focus(); }, [fijo]);

  async function alternar() {
    if (cambioEnCurso.current || !enLinea) return;
    cambioEnCurso.current = true;
    try {
      if (await cambiar(otroModo) && montado.current) establecerModo(otroModo);
    } finally { cambioEnCurso.current = false; }
  }

  function actuar(paso: Paso) {
    if (cambioEnCurso.current || cambiando || !enLinea) return;
    switch (paso.accion) {
      case 'subir_horario':
      case 'agregar': establecerCaptura(true); break;
      case 'importar_calendario': abrirImportar(); break;
      case 'agregar_compromiso': establecerFijo(true); break;
    }
  }

  return <ProveedorVocabulario modo={modo}>
    <section className="orbit-aparece space-y-6 [overflow-wrap:anywhere]">
      <div>
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-[#647168]">Tu punto de partida</p>
        <h1 ref={titulo} tabIndex={-1} className="text-3xl font-semibold tracking-tight outline-none">Entendí esto</h1>
        <ul className="mt-4 space-y-3 text-sm leading-6 text-[#647168]">{resultado.resumen.map((frase, i) => <li key={i}>{frase}</li>)}</ul>
      </div>
      <div className="space-y-4 rounded-3xl border border-[#E3E8DE] bg-[#E7F0E7] p-5">
        <h2 className="text-xl font-semibold">{esRecomendado ? resultado.recomendacion.titulo : `Elegiste Orbit para ${nombreModo(modo)}`}</h2>
        <p className="text-sm leading-6 text-[#647168]">{esRecomendado ? resultado.recomendacion.motivo : modo === 'profesional'
          ? 'Las mismas funciones, con palabras para tu trabajo: proyectos, pendientes y días hábiles.'
          : 'Las mismas funciones, con palabras para tus estudios: materias, tareas y exámenes.'}</p>
        {esRecomendado && <ul className="space-y-2 text-sm leading-6">{resultado.recomendacion.incluye.map((texto, i) => <li key={i} className="flex gap-2">
          <span aria-hidden="true" className="text-[#35695D]">✓</span><span>{texto}</span>
        </li>)}</ul>}
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={cambiando} onClick={() => { if (!cambioEnCurso.current) router.push('/dia'); }} className={principal}>Empezar</button>
          <button type="button" disabled={cambiando || !enLinea} onClick={() => void alternar()}
            className={boton + ' text-[#35695D] underline underline-offset-4'}>
            {cambiando ? 'Cambiando modo…' : esRecomendado ? `Prefiero Orbit para ${nombreModo(otroModo)}` : `Volver a Orbit para ${nombreModo(recomendado)} (recomendado)`}
          </button>
        </div>
        <p role="status" aria-live="polite" className="sr-only">
          {cambiando ? 'Guardando tu modo…' : `Modo elegido: Orbit para ${nombreModo(modo)}.`}
        </p>
        {error && <p role="alert" className="text-sm leading-6 text-[#263D34]">{error}</p>}
        <NecesitasInternet />
      </div>
      <div className="space-y-3 text-sm leading-6 text-[#647168]">
        <h2 className="font-semibold text-[#263D34]">Tu primer paso</h2>
        <button type="button" disabled={cambiando || !enLinea} className={principal}
          onClick={() => actuar(primerPaso)}>{primerPaso.texto}</button>
        <ul className="space-y-2">{otrosPasos.map((p, i) => <li key={i}>
          <button type="button" disabled={cambiando || !enLinea} className={boton + ' text-left text-[#35695D] underline underline-offset-4'}
            onClick={() => actuar(p)}>{p.texto}</button>
        </li>)}</ul>
      </div>
      {fijo && <section ref={compromiso} tabIndex={-1} aria-label="Agregar compromiso fijo" className="outline-none">
        <FijoSemanal />
      </section>}
      {resultado.sugerirAvisos && <BurbujaAvisos />}
      <ImportarCalendario />
      {captura && <CapturaInicio onCerrar={() => establecerCaptura(false)} />}
    </section>
  </ProveedorVocabulario>;
}
