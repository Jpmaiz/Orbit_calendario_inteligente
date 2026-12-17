'use client';

import { useCallback, useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ORBIT_AGREGADO } from '../ia/CapturaRapida';
import PanelPlanEstudio from '../plan/PanelPlanEstudio';
import { formatearHoras } from '../estimacion/estimacionFrontend';
import { useVocabulario } from '../vocabulario/ProveedorVocabulario';
import { useEnLinea } from '../pwa/useEnLinea';
import NecesitasInternet from '../pwa/NecesitasInternet';
import type { Accion, armarResumen } from '@/lib/resumen/semana';

type Resumen = Pick<ReturnType<typeof armarResumen>, 'titulo' | 'destacar' | 'frase' | 'semanaPasada' | 'vencen' | 'sugerencias'>;
const objeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Solo acepta el contrato publicado; un error de carga hace que la tarjeta se oculte. */
export function leerResumenSemana(valor: unknown): Resumen {
  if (!objeto(valor) || typeof valor.titulo !== 'string' || typeof valor.frase !== 'string'
    || typeof valor.destacar !== 'boolean' || (valor.semanaPasada !== null && typeof valor.semanaPasada !== 'string')
    || !Array.isArray(valor.vencen) || !Array.isArray(valor.sugerencias)) throw new Error('Resumen no válido.');
  for (const t of valor.vencen) {
    if (!objeto(t) || typeof t.id !== 'string' || typeof t.titulo !== 'string' || typeof t.dia !== 'string'
      || typeof t.fechaLimite !== 'string' || typeof t.faltanHoras !== 'number' || !Number.isFinite(t.faltanHoras) || t.faltanHoras < 0
      || (t.materia !== null && (!objeto(t.materia) || typeof t.materia.nombre !== 'string'
        || (t.materia.color !== null && typeof t.materia.color !== 'string')))) throw new Error('Vencimiento no válido.');
  }
  for (const s of valor.sugerencias) {
    if (!objeto(s) || typeof s.id !== 'string' || typeof s.texto !== 'string' || typeof s.boton !== 'string' || !objeto(s.accion)
      || !['planificar', 'ver_semana', 'subir_horario', 'agregar_compromiso', 'agregar'].includes(String(s.accion.tipo))
      || (s.accion.tipo === 'planificar' && (typeof s.accion.tareaId !== 'string' || !s.accion.tareaId))) throw new Error('Sugerencia no válida.');
  }
  return valor as Resumen;
}

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const tarjeta = 'orbit-aparece rounded-[28px] border border-[#E3E8DE] bg-white p-[18px] text-[#263D34] [overflow-wrap:anywhere]';

/** Autónomo: JP lo inserta en Día/Semana; soloSiDestacar limita la presentación, no inventa datos. */
export default function TarjetaSemana({ soloSiDestacar = false }: { soloSiDestacar?: boolean }) {
  const { modo } = useVocabulario();
  const [revision, establecerRevision] = useState(0);
  const [carga, establecerCarga] = useState<{ modo: string; revision: number; datos: Resumen | null } | null>(null);
  const [plan, establecerPlan] = useState<{ tareaId: string; titulo: string } | null>(null);
  const id = useId();
  const enLinea = useEnLinea();
  const router = useRouter();
  const recargar = useCallback(() => establecerRevision((v) => v + 1), []);

  useEffect(() => {
    window.addEventListener(ORBIT_AGREGADO, recargar);
    window.addEventListener('online', recargar);
    return () => {
      window.removeEventListener(ORBIT_AGREGADO, recargar);
      window.removeEventListener('online', recargar);
    };
  }, [recargar]);

  useEffect(() => {
    const controlador = new AbortController();
    void (async () => {
      try {
        const respuesta = await fetch('/api/resumen/semana', { cache: 'no-store', signal: controlador.signal });
        if (!respuesta.ok) throw new Error('No se pudo cargar el resumen.');
        const datos = leerResumenSemana(await respuesta.json());
        if (!controlador.signal.aborted) establecerCarga({ modo, revision, datos });
      } catch {
        if (!controlador.signal.aborted) establecerCarga({ modo, revision, datos: null });
      }
    })();
    return () => controlador.abort();
  }, [revision, modo]);

  function actuar(accion: Accion, texto: string) {
    if (!enLinea) return;
    if (accion.tipo === 'planificar') {
      const titulo = carga?.datos?.vencen.find((t) => t.id === accion.tareaId)?.titulo ?? texto;
      establecerPlan({ tareaId: accion.tareaId, titulo });
    } else router.push(accion.tipo === 'ver_semana' ? '/semana' : '/dia/nueva');
  }

  const cargando = !carga || carga.modo !== modo || carga.revision !== revision;
  const datos = cargando ? null : carga.datos;
  const mostrar = datos && (!soloSiDestacar || datos.destacar);
  return <>
    {cargando ? <section role="status" aria-label="Cargando resumen de la semana" className={tarjeta + ' space-y-3'}>
      <span className="sr-only">Cargando tu semana…</span>
      <div aria-hidden="true" className="h-6 w-2/3 animate-pulse rounded-lg bg-[#ECEFE7] motion-reduce:animate-none" />
      <div aria-hidden="true" className="h-14 animate-pulse rounded-xl bg-[#F6F7F2] motion-reduce:animate-none" />
    </section> : mostrar ? <section aria-labelledby={id} className={tarjeta + ' space-y-4'}>
      <header className="space-y-2">
        <h2 id={id} className="text-lg font-bold tracking-tight">{datos.titulo}</h2>
        <p className="text-sm leading-6">{datos.frase}</p>
        {datos.semanaPasada && <p className="text-sm leading-6 text-[#647168]">{datos.semanaPasada}</p>}
      </header>
      {datos.vencen.length > 0 && <ul className="space-y-3 border-t border-[#E3E8DE] pt-4">
        {datos.vencen.slice(0, 6).map((t) => <li key={t.id} className="flex items-start gap-3 text-sm leading-6">
          <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: t.materia?.color ?? '#9AA39C' }} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2">
              <time dateTime={t.fechaLimite} className="text-xs font-semibold text-[#647168]">{t.dia}</time>
              <span className="font-semibold">{t.titulo}</span>
            </div>
            {t.faltanHoras > 0 && <p className="text-xs text-[#647168]">faltan {formatearHoras(t.faltanHoras)}</p>}
          </div>
        </li>)}
      </ul>}
      {datos.sugerencias.length > 0 && <div className="space-y-2 border-t border-[#E3E8DE] pt-4">
        <h3 className="text-sm font-semibold">Orbit te sugiere</h3>
        <ul className="space-y-3">{datos.sugerencias.map((s) => <li key={s.id} className="text-sm leading-6">
          <p className="text-[#647168]">{s.texto}</p>
          <button type="button" disabled={!enLinea || plan !== null} onClick={() => actuar(s.accion, s.texto)}
            className={'-ml-2 min-h-11 rounded-lg px-2 py-2 text-left font-semibold text-[#35695D] underline underline-offset-4 hover:text-[#2D5C51] disabled:cursor-not-allowed disabled:opacity-50 ' + foco}>{s.boton}</button>
        </li>)}</ul>
      </div>}
      <NecesitasInternet />
    </section> : null}
    {plan && <PanelPlanEstudio tareaId={plan.tareaId} titulo={plan.titulo} onCerrar={() => {
      establecerPlan(null);
      recargar();
    }} />}
  </>;
}
