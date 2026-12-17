'use client';

import { useCallback, useEffect, useId, useState, type CSSProperties } from 'react';
import { useVocabulario } from '../vocabulario/ProveedorVocabulario';
import { useEnLinea } from '../pwa/useEnLinea';
import NecesitasInternet from '../pwa/NecesitasInternet';
import { mensajeError } from '../pwa/errorRed';
import { sumarDias } from '../calendario/agendaSemana';
import { AGENDA_ACTUALIZADA } from '../calendario/actualizacionAgenda';
import { Flecha } from '../calendario/IconosCalendario';
import type { resumirHoras } from '@/lib/plan/horas';

type DatosHoras = { desde: string; hasta: string } & ReturnType<typeof resumirHoras>;
const objeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const horasValidas = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const fechaValida = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
  && !Number.isNaN(new Date(v + 'T12:00:00Z').getTime()) && new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v;

export function leerHorasSemana(valor: unknown): DatosHoras {
  if (!objeto(valor) || !fechaValida(valor.desde) || !fechaValida(valor.hasta)
    || sumarDias(valor.desde, 6) !== valor.hasta || !objeto(valor.total)
    || !horasValidas(valor.total.hechas) || !horasValidas(valor.total.planificadas)
    || !Array.isArray(valor.porMateria)) throw new Error('No se pudo leer el resumen de horas.');
  for (const fila of valor.porMateria) {
    if (!objeto(fila) || (fila.materiaId !== null && typeof fila.materiaId !== 'string')
      || (fila.nombre !== null && typeof fila.nombre !== 'string') || (fila.color !== null && typeof fila.color !== 'string')
      || !horasValidas(fila.hechas) || !horasValidas(fila.planificadas)) throw new Error('No se pudieron leer las horas por actividad.');
  }
  return valor as DatosHoras;
}

const numero = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 1 });
const mes = new Intl.DateTimeFormat('es-BO', { timeZone: 'UTC', month: 'short' });
/** Igual que en Calendario: «14 – 20 dic» (o «29 dic – 4 ene» si cambia el mes). */
function rango(desde: string, hasta: string) {
  const m = (d: string) => mes.format(new Date(d + 'T12:00:00Z')).replace('.', '');
  const d1 = Number(desde.slice(-2)), d2 = Number(hasta.slice(-2));
  return m(desde) === m(hasta) ? `${d1} – ${d2} ${m(hasta)}` : `${d1} ${m(desde)} – ${d2} ${m(hasta)}`;
}
const flecha = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] text-[#4C5A51] hover:bg-[#EEF1EA] disabled:cursor-not-allowed disabled:opacity-50 ' + 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const boton = 'inline-flex min-h-11 items-center justify-center rounded-xl px-3 py-2 text-sm font-semibold text-[#35695D] hover:bg-[#F6F7F2] disabled:cursor-not-allowed disabled:opacity-50 ' + foco;
type Carga = { clave: string; revision: number; modo: string } & ({ datos: DatosHoras; error: null } | { datos: null; error: string });

/** Autónomo: JP lo inserta en Perfil bajo el proveedor real de vocabulario. */
export default function HorasSemana({ style }: { style?: CSSProperties }) {
  const { vocabulario: v, funciones, modo } = useVocabulario();
  const enLinea = useEnLinea();
  const id = useId();
  const [semana, establecerSemana] = useState<string | null>(null);
  const [revision, establecerRevision] = useState(0);
  const [carga, establecerCarga] = useState<Carga | null>(null);
  const clave = semana ?? 'actual';
  const recargar = useCallback(() => establecerRevision((n) => n + 1), []);

  useEffect(() => {
    window.addEventListener('online', recargar);
    window.addEventListener(AGENDA_ACTUALIZADA, recargar);
    return () => {
      window.removeEventListener('online', recargar);
      window.removeEventListener(AGENDA_ACTUALIZADA, recargar);
    };
  }, [recargar]);

  useEffect(() => {
    const controlador = new AbortController();
    void (async () => {
      try {
        const url = '/api/horas' + (semana ? '?semana=' + encodeURIComponent(semana) : '');
        const respuesta = await fetch(url, { cache: 'no-store', signal: controlador.signal });
        const contenido: unknown = await respuesta.json().catch(() => null);
        if (!respuesta.ok) throw new Error(objeto(contenido) && typeof contenido.error === 'string'
          ? contenido.error : 'No se pudieron cargar tus horas.');
        const datos = leerHorasSemana(contenido);
        if (!controlador.signal.aborted) establecerCarga({ clave, modo, revision, datos, error: null });
      } catch (fallo) {
        if (!controlador.signal.aborted) establecerCarga({ clave, modo, revision, datos: null,
          error: mensajeError(fallo, 'No se pudieron cargar tus horas.') });
      }
    })();
    return () => controlador.abort();
  }, [semana, clave, modo, revision]);

  const cargando = !carga || carga.clave !== clave || carga.modo !== modo || carga.revision !== revision;
  const datos = cargando ? null : carga.datos;
  const error = cargando ? null : carga.error;
  const titulo = 'Tus horas por ' + v.materia.toLocaleLowerCase('es');

  return <section aria-labelledby={id} aria-busy={cargando} style={style}
    className="orbit-aparece flex flex-col gap-4 rounded-[28px] bg-white p-[18px] text-[#263D34] shadow-[inset_0_0_0_1px_#E3E8DE] [overflow-wrap:anywhere]">
    <h2 id={id} className="text-base font-bold">{titulo}</h2>
    {cargando ? <div role="status" className="space-y-3">
      <span className="sr-only">Cargando tus horas…</span>
      <div aria-hidden="true" className="h-11 animate-pulse rounded-xl bg-[#F6F7F2] motion-reduce:animate-none" />
      <div aria-hidden="true" className="h-20 animate-pulse rounded-xl bg-[#ECEFE7] motion-reduce:animate-none" />
    </div> : datos ? <>
      <div className="flex items-center justify-between gap-1">
        <button type="button" disabled={!enLinea} aria-label="Semana anterior" className={flecha}
          onClick={() => establecerSemana(sumarDias(datos.desde, -7))}>
          <Flecha direccion="izquierda" />
        </button>
        <p aria-live="polite" aria-atomic="true" className="min-w-0 text-center text-[15px] font-semibold tabular-nums text-[#263D34]">
          {rango(datos.desde, datos.hasta)}
        </p>
        <button type="button" disabled={!enLinea} aria-label="Semana siguiente" className={flecha}
          onClick={() => establecerSemana(sumarDias(datos.desde, 7))}>
          <Flecha direccion="derecha" />
        </button>
      </div>
      <dl className="grid grid-cols-2 gap-3 rounded-2xl bg-[#F6F7F2] p-4">
        <div><dt className="text-xs text-[#647168]">Realizadas</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{numero.format(datos.total.hechas)} h</dd></div>
        <div><dt className="text-xs text-[#647168]">Planificadas</dt><dd className="mt-1 text-xl font-semibold tabular-nums">{numero.format(datos.total.planificadas)} h</dd></div>
      </dl>
      {datos.porMateria.length === 0
        ? <p className="text-sm leading-6 text-[#647168]">Todavía no hay horas planificadas en esta semana.</p>
        : <ul className="space-y-4">{datos.porMateria.map((fila) => {
          const nombre = fila.nombre ?? 'Otros';
          const maximo = Math.max(fila.planificadas, fila.hechas) || 1;
          const porcentaje = fila.planificadas > 0 ? Math.min(100, fila.hechas / fila.planificadas * 100) : 0;
          const texto = `${numero.format(fila.hechas)} de ${numero.format(fila.planificadas)} h`;
          return <li key={fila.materiaId ?? 'sin-asignar'} className="space-y-2">
            <div className="flex flex-wrap justify-between gap-x-3 gap-y-1 text-sm leading-6">
              <span className="min-w-0 font-medium">{nombre}</span><span className="text-[#647168] tabular-nums">{texto}</span>
            </div>
            <div role="progressbar" aria-label={nombre} aria-valuemin={0} aria-valuemax={maximo} aria-valuenow={fila.hechas}
              aria-valuetext={`${numero.format(fila.hechas)} horas realizadas de ${numero.format(fila.planificadas)} planificadas`}
              className="h-2 overflow-hidden rounded-full bg-[#ECEFE7]">
              <div className="h-full rounded-full transition-[width] motion-reduce:transition-none"
                style={{ width: porcentaje + '%', backgroundColor: fila.color ?? '#35695D' }} />
            </div>
          </li>;
        })}</ul>}
      {funciones.exportarHoras && <a href={'/api/horas?formato=csv&semana=' + encodeURIComponent(datos.desde)}
        aria-disabled={!enLinea} tabIndex={enLinea ? undefined : -1} onClick={(e) => { if (!enLinea) e.preventDefault(); }}
        className={boton + ' -ml-3 self-start text-left ' + (!enLinea ? 'pointer-events-none opacity-50' : '')}>Descargar horas (CSV)</a>}
    </> : <div className="space-y-2">
      <p role="alert" className="text-sm leading-6 text-[#647168]">{error}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={!enLinea} className={boton} onClick={recargar}>Volver a cargar</button>
        {semana && <button type="button" disabled={!enLinea} className={boton} onClick={() => establecerSemana(null)}>Semana actual</button>}
      </div>
    </div>}
    <NecesitasInternet />
  </section>;
}
