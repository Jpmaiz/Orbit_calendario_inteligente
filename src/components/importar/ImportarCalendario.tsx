'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useEnLinea } from '../pwa/useEnLinea';
import NecesitasInternet from '../pwa/NecesitasInternet';
import { mensajeError } from '../pwa/errorRed';
import { leerMateriasPerfil } from '../dashboard/resumenPerfil';
import FilaImportar, { type Eleccion, type MateriaLista } from './FilaImportar';
import {
  ABRIR_IMPORTAR, deshacerImportacion, leerCalendario, traer,
  type Decision, type ItemImportar, type Lectura, type MateriaElegida, type Resultado,
} from './contratoImportar';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const MAX_BYTES = 4 * 1024 * 1024;

type Paso =
  | { tipo: 'elegir'; error?: string }
  | { tipo: 'leyendo'; nombre: string }
  | { tipo: 'revisar'; lectura: Lectura }
  | { tipo: 'trayendo'; lectura: Lectura }
  | { tipo: 'listo'; lectura: Lectura; resultado: Resultado }
  | { tipo: 'deshaciendo'; lectura: Lectura; resultado: Resultado }
  | { tipo: 'deshecho' };

const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const IGNORADOS: Record<string, [string, string]> = {
  pasados: ['que ya pasó', 'que ya pasaron'], lejanos: ['muy adelante', 'muy adelante'], deOrbit: ['que salió de Orbit', 'que salieron de Orbit'],
  cancelados: ['cancelado', 'cancelados'], diarios: ['repetición diaria', 'repeticiones diarias'], aperturas: ['aviso de apertura', 'avisos de apertura'],
  excepciones: ['excepción', 'excepciones'],
};
const SECCIONES: { clave: string; titulo: string; plegada: boolean; de: (i: ItemImportar) => boolean }[] = [
  { clave: 'horario', titulo: 'Horario semanal', plegada: false, de: (i) => i.grupo === 'horario' },
  { clave: 'actividades', titulo: 'Exámenes y entregas', plegada: false, de: (i) => i.grupo === 'actividades' },
  { clave: 'eventos', titulo: 'Eventos', plegada: false, de: (i) => i.grupo === 'eventos' },
  { clave: 'personales', titulo: 'Personales', plegada: true, de: (i) => i.grupo === 'personales' },
  { clave: 'ya', titulo: 'Ya en Orbit', plegada: true, de: () => true },
];
const yaEnOrbit = (i: ItemImportar) => i.estado === 'ya_esta' || i.estado === 'borrado';

/** Solo lo que el usuario cambió respecto de lo que propuso el back. */
function materiaCambiada(item: ItemImportar, m: MateriaElegida | undefined): MateriaElegida | undefined {
  const p = item.materiaPropuesta;
  if (!m) return undefined;
  if (m.accion === 'vincular' && p.accion === 'vincular' && p.materiaId === m.materiaId) return undefined;
  if (m.accion === 'crear' && p.accion === 'crear' && p.nombre === m.nombre) return undefined;
  if (m.accion === 'ninguna' && p.accion === 'ninguna') return undefined;
  return m;
}

/** Ícono de órbita que gira mientras lee. */
function Leyendo() {
  return <svg aria-hidden="true" viewBox="0 0 64 64" className="h-16 w-16">
    <circle cx="32" cy="32" r="24" fill="none" stroke="#CFE0D7" strokeWidth="2" strokeDasharray="3 5" />
    <circle cx="32" cy="32" r="6" fill="#35695D" />
    <g className="orbit-gira" style={{ transformOrigin: '32px 32px', animationDuration: '1.6s' }}><circle cx="32" cy="8" r="4.5" fill="#7FAE97" /></g>
  </svg>;
}

/**
 * «Traer de otro calendario» (v2.18): hoja que se abre desde Perfil o desde la captura (con un .ics o .zip).
 * Elegir → Leyendo → Revisa antes de traer → Listo (con Deshacer). Nada se guarda hasta «Traer».
 */
export default function ImportarCalendario() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const entrada = useRef<HTMLInputElement>(null);
  const enLinea = useEnLinea();
  const [paso, establecerPaso] = useState<Paso>({ tipo: 'elegir' });
  const [modo, establecerModo] = useState<'archivo' | 'enlace' | null>(null);
  const [enlace, establecerEnlace] = useState('');
  const [ayuda, establecerAyuda] = useState(false);
  const [elecciones, establecerElecciones] = useState<Map<number, Eleccion>>(new Map());
  const [abiertas, establecerAbiertas] = useState<Set<string>>(new Set());
  const [materias, establecerMaterias] = useState<MateriaLista[]>([]);
  const [errorTraer, establecerErrorTraer] = useState<string | null>(null);
  const ocupado = paso.tipo === 'leyendo' || paso.tipo === 'trayendo' || paso.tipo === 'deshaciendo';

  useEffect(() => {
    const abrir = (e: Event) => {
      const archivo = (e as CustomEvent<File | undefined>).detail;
      establecerPaso({ tipo: 'elegir' });
      establecerModo(null);
      establecerEnlace('');
      establecerErrorTraer(null);
      dialogo.current?.showModal();
      if (archivo) void leer({ archivo });
    };
    window.addEventListener(ABRIR_IMPORTAR, abrir);
    return () => window.removeEventListener(ABRIR_IMPORTAR, abrir);
  }, []);

  async function leer(fuente: { archivo: File } | { enlace: string }) {
    if ('archivo' in fuente && fuente.archivo.size > MAX_BYTES) {
      establecerPaso({ tipo: 'elegir', error: 'El archivo pesa más de 4 MB. Prueba con el enlace del calendario.' });
      return;
    }
    establecerPaso({ tipo: 'leyendo', nombre: 'archivo' in fuente ? fuente.archivo.name : 'tu enlace' });
    try {
      const [lectura, listaMaterias] = await Promise.all([
        leerCalendario(fuente),
        fetch('/api/materias', { cache: 'no-store' }).then((r) => r.json()).then(leerMateriasPerfil).catch(() => [] as MateriaLista[]),
      ]);
      establecerMaterias(listaMaterias);
      establecerElecciones(new Map(lectura.items.map((i) => [i.indice, { marcado: i.incluir && i.estado !== 'ya_esta' }])));
      establecerAbiertas(new Set(SECCIONES.filter((s) => !s.plegada).map((s) => s.clave)));
      establecerPaso({ tipo: 'revisar', lectura });
    } catch (e) {
      establecerPaso({ tipo: 'elegir', error: mensajeError(e, 'No pude leer ese calendario.') });
    }
  }

  function cambiar(indice: number, cambio: Partial<Eleccion>) {
    establecerElecciones((actual) => {
      const nuevo = new Map(actual);
      nuevo.set(indice, { ...(actual.get(indice) ?? { marcado: false }), ...cambio });
      return nuevo;
    });
  }

  async function confirmar(lectura: Lectura) {
    const decisiones: Decision[] = lectura.items.flatMap((i) => {
      const e = elecciones.get(i.indice);
      if (!e?.marcado || i.estado === 'ya_esta') return [];
      const materia = materiaCambiada(i, e.materia);
      const tipo = e.tipo && e.tipo !== i.tipo ? e.tipo : undefined;
      return [{ indice: i.indice, ...(materia ? { materia } : {}), ...(tipo ? { tipo } : {}), ...(i.estado === 'parecido' && e.esOtra ? { esLaMisma: false as const } : {}) }];
    });
    establecerErrorTraer(null);
    establecerPaso({ tipo: 'trayendo', lectura });
    try {
      establecerPaso({ tipo: 'listo', lectura, resultado: await traer(lectura.importacionId, decisiones) });
    } catch (e) {
      establecerErrorTraer(mensajeError(e, 'No se pudo traer. Inténtalo de nuevo.'));
      establecerPaso({ tipo: 'revisar', lectura });
    }
  }

  async function deshacer(lectura: Lectura, resultado: Resultado) {
    establecerPaso({ tipo: 'deshaciendo', lectura, resultado });
    try {
      await deshacerImportacion(lectura.importacionId);
      establecerPaso({ tipo: 'deshecho' });
    } catch (e) {
      establecerErrorTraer(mensajeError(e, 'No se pudo deshacer.'));
      establecerPaso({ tipo: 'listo', lectura, resultado });
    }
  }

  const cerrar = () => { if (!ocupado) dialogo.current?.close(); };

  return <dialog ref={dialogo} aria-labelledby="importar-titulo"
    onClick={(e) => { if (e.target === dialogo.current) cerrar(); }} onCancel={(e) => { if (ocupado) e.preventDefault(); }}
    className="orbit-hoja fixed inset-0 m-auto flex max-h-[calc(100dvh-2rem)] w-[calc(100%_-_2rem)] max-w-lg flex-col overflow-hidden rounded-3xl border border-[#E4E8DF] bg-[#FAFBF7] p-0 text-[#263D34] shadow-xl backdrop:bg-[#142E27]/35 [&:not([open])]:hidden max-md:mb-2 max-md:mt-auto max-md:max-h-[calc(100dvh-3.5rem)] max-md:w-[calc(100%_-_1rem)] max-md:max-w-none">
    <header className="flex items-start gap-3 px-5 pb-3 pt-5">
      <div className="min-w-0 flex-1">
        <h2 id="importar-titulo" className="text-lg font-bold tracking-[-0.01em]">
          {paso.tipo === 'revisar' || paso.tipo === 'trayendo' ? 'Revisa antes de traer' : 'Traer de otro calendario'}
        </h2>
        {(paso.tipo === 'revisar' || paso.tipo === 'trayendo') && <p className="mt-0.5 truncate text-[13px] text-[#647168]">{paso.lectura.fuente}</p>}
      </div>
      <button type="button" aria-label="Cerrar" disabled={ocupado} onClick={cerrar}
        className={'-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-[#8A958D] hover:bg-[#EEF1EA] disabled:opacity-40 ' + foco}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </header>

    <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 [overflow-wrap:anywhere]">
      {paso.tipo === 'elegir' && <div className="orbit-aparece flex flex-col gap-3">
        <p className="text-[14px] leading-relaxed text-[#647168]">Google, Moodle, Outlook o iCloud. Revisas todo antes de traer; nada se guarda solo.</p>
        {paso.error && <p role="alert" className="rounded-2xl bg-[#FCF2DE] px-4 py-3 text-[13.5px] leading-snug text-[#4A3810]">{paso.error}</p>}

        <input ref={entrada} type="file" accept=".ics,.zip,text/calendar" className="sr-only" tabIndex={-1} aria-hidden="true"
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void leer({ archivo: f }); }} />
        <div className="grid grid-cols-2 gap-2.5">
          {([
            { m: 'archivo' as const, titulo: 'Subir archivo', sub: '.ics o el .zip de Google', icono: <path d="M12 15V4m0 0L8 8m4-4 4 4M5 14v5h14v-5" /> },
            { m: 'enlace' as const, titulo: 'Pegar enlace', sub: 'Moodle, Google o iCloud', icono: <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /> },
          ]).map((o) => <button key={o.m} type="button" disabled={!enLinea} aria-pressed={modo === o.m}
            onClick={() => { if (o.m === 'archivo') { establecerModo('archivo'); entrada.current?.click(); } else establecerModo('enlace'); }}
            className={'flex min-h-[112px] flex-col items-start justify-between gap-3 rounded-[22px] p-4 text-left transition-colors disabled:opacity-50 ' + foco + ' ' +
              (modo === o.m ? 'bg-[#E3EEE6] shadow-[inset_0_0_0_1.5px_#35695D]' : 'bg-white shadow-[inset_0_0_0_1px_#E3E8DE] hover:bg-[#F6F8F3]')}>
            <span aria-hidden="true" className="grid h-9 w-9 place-items-center rounded-xl bg-[#234F45] text-white">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]">{o.icono}</svg>
            </span>
            <span><span className="block text-[15px] font-bold">{o.titulo}</span><span className="block text-[12.5px] text-[#647168]">{o.sub}</span></span>
          </button>)}
        </div>

        {modo === 'enlace' && <form className="orbit-aparece flex gap-2" onSubmit={(e) => { e.preventDefault(); if (enlace.trim()) void leer({ enlace: enlace.trim() }); }}>
          <label htmlFor="importar-enlace" className="sr-only">Enlace del calendario</label>
          <input id="importar-enlace" type="url" inputMode="url" autoFocus value={enlace} onChange={(e) => establecerEnlace(e.target.value)}
            placeholder="https://… o webcal://…" autoComplete="off" spellCheck={false}
            className="min-h-12 min-w-0 flex-1 rounded-2xl border border-[#CEDFD5] bg-white px-4 text-base outline-none focus:border-[#28746B] focus:shadow-[0_0_0_4px_rgba(40,116,107,.14)]" />
          <button type="submit" disabled={!enlace.trim() || !enLinea}
            className={'min-h-12 shrink-0 rounded-2xl bg-[#35695D] px-5 text-sm font-semibold text-white hover:bg-[#2D5C51] disabled:bg-[#E3E8DE] disabled:text-[#8A958D] ' + foco}>Leer</button>
        </form>}
        <NecesitasInternet />

        <div className="rounded-2xl bg-[#F1F5EF]">
          <button type="button" aria-expanded={ayuda} onClick={() => establecerAyuda((v) => !v)}
            className={'flex min-h-11 w-full items-center justify-between gap-2 rounded-2xl px-4 text-left text-[13.5px] font-semibold text-[#35695D] ' + foco}>
            ¿Dónde lo encuentro?
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={'h-4 w-4 transition-transform ' + (ayuda ? 'rotate-180' : '')}><path d="m6 9 6 6 6-6" /></svg>
          </button>
          {ayuda && <dl className="orbit-aparece space-y-2.5 px-4 pb-4 text-[13px] leading-snug">
            {[
              ['Google', 'Configuración → Importar y exportar → Exportar. Baja un .zip: súbelo tal cual.'],
              ['Moodle', 'Calendario → Exportar calendario → copia la URL.'],
              ['iPhone', 'iCloud → comparte el calendario como público → copia el enlace.'],
            ].map(([quien, como]) => <div key={quien}><dt className="font-semibold text-[#263D34]">{quien}</dt><dd className="text-[#647168]">{como}</dd></div>)}
          </dl>}
        </div>
      </div>}

      {paso.tipo === 'leyendo' && <div role="status" className="orbit-aparece flex flex-col items-center gap-3 py-12 text-center">
        <Leyendo />
        <p className="text-[15px] font-semibold">Leyendo tu calendario…</p>
        <p className="max-w-[260px] truncate text-[13px] text-[#8A958D]">{paso.nombre} · puede tardar unos segundos</p>
      </div>}

      {(paso.tipo === 'revisar' || paso.tipo === 'trayendo') && <Revision lectura={paso.lectura} elecciones={elecciones} materias={materias}
        abiertas={abiertas} alternarSeccion={(c) => establecerAbiertas((a) => { const n = new Set(a); if (n.has(c)) n.delete(c); else n.add(c); return n; })}
        cambiar={cambiar} deshabilitado={paso.tipo === 'trayendo' || !enLinea} />}

      {(paso.tipo === 'listo' || paso.tipo === 'deshaciendo') && <Listo resultado={paso.resultado} error={errorTraer}
        deshaciendo={paso.tipo === 'deshaciendo'} deshacer={() => void deshacer(paso.lectura, paso.resultado)} cerrar={cerrar} enLinea={enLinea} />}

      {paso.tipo === 'deshecho' && <div role="status" className="orbit-aparece flex flex-col items-center gap-3 py-10 text-center">
        <p className="text-[15px] font-semibold">Hecho, todo quedó como antes.</p>
        <button type="button" onClick={cerrar} className={'min-h-11 rounded-full px-5 text-sm font-semibold text-[#35695D] hover:bg-[#EEF3EC] ' + foco}>Cerrar</button>
      </div>}
    </div>

    {(paso.tipo === 'revisar' || paso.tipo === 'trayendo') && (() => {
      const lectura = paso.lectura;
      const n = lectura.items.filter((i) => i.estado !== 'ya_esta' && elecciones.get(i.indice)?.marcado).length;
      return <footer className="border-t border-[#E8EBE5] bg-[#FAFBF7] px-5 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-3">
        {errorTraer && <p role="alert" className="mb-2 text-[13px] text-[#A34955]">{errorTraer}</p>}
        <NecesitasInternet className="mb-2" />
        <div className="flex items-center gap-2">
          <button type="button" disabled={paso.tipo === 'trayendo'} onClick={() => establecerPaso({ tipo: 'elegir' })}
            className={'min-h-12 rounded-2xl px-4 text-sm font-semibold text-[#647168] hover:bg-[#EEF1EA] ' + foco}>Atrás</button>
          <button type="button" disabled={n === 0 || paso.tipo === 'trayendo' || !enLinea} onClick={() => void confirmar(lectura)}
            className={'min-h-12 flex-1 rounded-2xl bg-[#234F45] text-[15px] font-semibold text-white transition-colors hover:bg-[#316457] disabled:bg-[#E3E8DE] disabled:text-[#8A958D] ' + foco}>
            <span aria-live="polite">{paso.tipo === 'trayendo' ? 'Trayendo…' : n === 0 ? 'Marca algo para traer' : `Traer ${n}`}</span>
          </button>
        </div>
      </footer>;
    })()}
  </dialog>;
}

function Revision({ lectura, elecciones, materias, abiertas, alternarSeccion, cambiar, deshabilitado }: {
  lectura: Lectura; elecciones: Map<number, Eleccion>; materias: MateriaLista[]; abiertas: Set<string>;
  alternarSeccion: (clave: string) => void; cambiar: (indice: number, c: Partial<Eleccion>) => void; deshabilitado: boolean;
}) {
  const r = lectura.resumen;
  const chips = [
    r.horario && `${r.horario} de tu horario`, r.actividades && plural(r.actividades, 'examen o entrega', 'exámenes y entregas'),
    r.eventos && plural(r.eventos, 'evento', 'eventos'), r.personales && plural(r.personales, 'personal', 'personales'),
    r.yaEstan && `${r.yaEstan} ya estaban`,
  ].filter(Boolean) as string[];
  const ignorados = Object.entries(lectura.ignorados).filter(([k, n]) => n > 0 && IGNORADOS[k]).map(([k, n]) => `${n} ${IGNORADOS[k][n === 1 ? 0 : 1]}`);

  return <div className="orbit-aparece flex flex-col gap-4">
    <div className="flex flex-col gap-2">
      {chips.length > 0 && <ul className="flex flex-wrap gap-1.5">
        {chips.map((c) => <li key={c} className="rounded-full bg-[#E3EEE6] px-3 py-1.5 text-[12.5px] font-semibold text-[#1F5D50]">{c}</li>)}
      </ul>}
      {lectura.advertencias.map((a) => <p key={a} className="rounded-2xl bg-[#FCF2DE] px-3.5 py-2.5 text-[13px] leading-snug text-[#4A3810]">{a}</p>)}
      {ignorados.length > 0 && <p className="text-[12.5px] text-[#8A958D]">No traigo: {ignorados.join(', ')}.</p>}
    </div>

    {SECCIONES.map((s) => {
      const items = lectura.items.filter((i) => (s.clave === 'ya' ? yaEnOrbit(i) : !yaEnOrbit(i) && s.de(i)));
      if (!items.length) return null;
      const abierta = abiertas.has(s.clave);
      const marcables = items.filter((i) => i.estado !== 'ya_esta' && i.estado !== 'horario_cambio');
      const marcados = items.filter((i) => i.estado !== 'ya_esta' && elecciones.get(i.indice)?.marcado).length;
      const todos = marcables.length > 0 && marcables.every((i) => elecciones.get(i.indice)?.marcado);
      return <section key={s.clave} aria-labelledby={'imp-' + s.clave} className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-expanded={abierta} onClick={() => alternarSeccion(s.clave)}
            className={'-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-left ' + foco}>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={'h-4 w-4 text-[#8A958D] transition-transform ' + (abierta ? 'rotate-90' : '')}><path d="m9 6 6 6-6 6" /></svg>
            <h3 id={'imp-' + s.clave} className={'text-[15px] font-bold ' + (s.clave === 'ya' ? 'text-[#8A958D]' : '')}>{s.titulo}</h3>
            <span className="text-[12.5px] tabular-nums text-[#8A958D]">{s.clave === 'ya' ? items.length : `${marcados}/${items.length}`}</span>
          </button>
          {abierta && marcables.length > 1 && <button type="button" disabled={deshabilitado}
            onClick={() => marcables.forEach((i) => cambiar(i.indice, { marcado: !todos }))}
            className={'min-h-11 rounded-lg px-2 text-[12.5px] font-semibold text-[#35695D] disabled:opacity-50 ' + foco}>{todos ? 'Quitar todas' : 'Marcar todas'}</button>}
        </div>
        {abierta && <ul className="flex flex-col gap-2">
          {items.map((i) => <FilaImportar key={i.indice} item={i} materias={materias} deshabilitado={deshabilitado}
            eleccion={elecciones.get(i.indice) ?? { marcado: false }} cambiar={(c) => cambiar(i.indice, c)} />)}
        </ul>}
      </section>;
    })}
  </div>;
}

function Listo({ resultado, error, deshaciendo, deshacer, cerrar, enLinea }: {
  resultado: Resultado; error: string | null; deshaciendo: boolean; deshacer: () => void; cerrar: () => void; enLinea: boolean;
}) {
  const { creados: c, actualizados } = resultado;
  const nuevas = c.tareas + c.eventos + c.clases;
  const detalle = [
    c.clases && plural(c.clases, 'clase', 'clases'), c.tareas && plural(c.tareas, 'examen o entrega', 'exámenes y entregas'),
    c.eventos && plural(c.eventos, 'evento', 'eventos'), c.materias && plural(c.materias, 'materia nueva', 'materias nuevas'),
    actualizados && plural(actualizados, 'actualizada', 'actualizadas'),
  ].filter(Boolean).join(' · ');
  return <div role="status" className="orbit-aparece flex flex-col items-center gap-3 py-8 text-center">
    <span aria-hidden="true" className="orbit-pop grid h-16 w-16 place-items-center rounded-full bg-[#E3EEE6]">
      <svg viewBox="0 0 24 24" fill="none" stroke="#35695D" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="h-8 w-8"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
    </span>
    <p className="text-[17px] font-bold">{nuevas > 0 ? `Listo: ${plural(nuevas, 'cosa nueva', 'cosas nuevas')} en Orbit` : actualizados > 0 ? 'Listo: Orbit quedó al día' : 'Listo, no había nada nuevo'}</p>
    {detalle && <p className="text-[13px] text-[#647168]">{detalle}</p>}
    {error && <p role="alert" className="text-[13px] text-[#A34955]">{error}</p>}
    <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
      <Link href="/semana" onClick={cerrar} className={'inline-flex min-h-11 items-center rounded-full bg-[#35695D] px-5 text-sm font-semibold text-white hover:bg-[#2D5C51] ' + foco}>Ver mi semana</Link>
      {(nuevas > 0 || actualizados > 0) && <button type="button" onClick={deshacer} disabled={deshaciendo || !enLinea}
        className={'min-h-11 rounded-full px-4 text-sm font-semibold text-[#647168] hover:bg-[#EEF1EA] disabled:opacity-50 ' + foco}>{deshaciendo ? 'Deshaciendo…' : 'Deshacer'}</button>}
    </div>
  </div>;
}
