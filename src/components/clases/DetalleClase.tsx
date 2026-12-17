'use client';

import { useVocabulario } from '@/components/vocabulario/ProveedorVocabulario';
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import NotasBorrador from '../ia/NotasBorrador';
import type { Nota } from '../ia/borradorCaptura';
import Interruptor from '../perfil/Interruptor';
import { IconoHito } from '../calendario/IconosCalendario';
import { cuantoFalta, tipoHito } from '../calendario/hitosCalendario';
import { diaEnBolivia } from '../calendario/organizarTareasDia';
import { useAhora } from '../calendario/useAhora';
import { duracion, minutoBolivia } from '../plan/grillaPlan';
import { useEnLinea } from '../pwa/useEnLinea';
import NecesitasInternet from '../pwa/NecesitasInternet';
import { mensajeError } from '../pwa/errorRed';
import { ABRIR_CLASE, guardarClase, guardarSesion, leerClase, type AbrirClase, type DatosClase, type SesionClase } from './contratoClase';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const zona = 'America/La_Paz';
const FONDO = '#FAFBF7';
const formatoDia = new Intl.DateTimeFormat('es-BO', { timeZone: zona, weekday: 'short', day: 'numeric', month: 'short' });
const formatoHora = new Intl.DateTimeFormat('es-BO', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const diaCorto = (fecha: string) => formatoDia.format(new Date(fecha + 'T12:00:00-04:00')).replace(/[.,]/g, '');
const aMinutos = (h: string) => { const [a, b] = h.split(':').map(Number); return a * 60 + (b || 0); };
const reducir = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
/** La tarjeta de origen se esconde mientras la hoja está abierta (así parece que es ella la que se estira). */
function esconder(tarjeta: HTMLElement | null, si: boolean) { if (tarjeta) tarjeta.style.visibility = si ? 'hidden' : ''; }

/** Mezcla dos colores #rrggbb (p = peso del primero). Se calcula en JS para poder animarlo. */
function rgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const n = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const v = parseInt(n.slice(0, 6), 16);
  return Number.isNaN(v) ? [128, 172, 195] : [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}
function mezclar(color: string, con: string, p: number) {
  const a = rgb(color), b = rgb(con);
  return `rgb(${a.map((x, i) => Math.round(x * p + b[i] * (1 - p))).join(',')})`;
}
const fuerte = (color: string) => mezclar(color, '#142E27', 0.58);

function Icono({ children, className = 'h-4 w-4' }: { children: ReactNode; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{children}</svg>;
}
const PIN = <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0C18.5 15.4 12 21 12 21Z" /><circle cx="12" cy="10" r="2.3" /></>;

/**
 * La órbita de la clase: un anillo que se dibuja, un arco con lo que ya pasó de la clase y un satélite que «aterriza»
 * en ese punto. Sin clase: anillo punteado en ámbar y el satélite quieto.
 */
function Orbita({ color, progreso, sinClase }: { color: string; progreso: number; sinClase: boolean }) {
  const angulo = Math.round(progreso * 360);
  const tono = sinClase ? '#C9973C' : fuerte(color);
  return <svg aria-hidden="true" viewBox="0 0 120 120" className="h-full w-full overflow-visible">
    <circle cx="60" cy="60" r="46" fill="none" stroke={sinClase ? '#E9CF9E' : mezclar(color, '#ffffff', 0.5)} strokeWidth="1.6"
      strokeDasharray={sinClase ? '2 5' : undefined} pathLength={100} className={sinClase ? undefined : 'orbit-anillo-traza'} />
    {!sinClase && progreso > 0 && <circle cx="60" cy="60" r="46" fill="none" stroke={tono} strokeWidth="3.2" strokeLinecap="round"
      pathLength={100} strokeDasharray="100" transform="rotate(-90 60 60)" className="orbit-arco"
      style={{ '--arco': 100 - progreso * 100 } as CSSProperties} />}
    <circle cx="60" cy="60" r="27" fill={sinClase ? '#FCF2DE' : mezclar(color, '#ffffff', 0.32)} className="orbit-pop" style={{ transformBox: 'fill-box', transformOrigin: 'center' }} />
    <g transform="translate(48 48)" style={{ color: tono }}>
      <path d="M1 3.6A1.3 1.3 0 0 1 2.3 2.3H8a2.3 2.3 0 0 1 2.3 2.3v17.1A2.1 2.1 0 0 0 8.2 19.6H1zM23 3.6a1.3 1.3 0 0 0-1.3-1.3H16a2.3 2.3 0 0 0-2.3 2.3v17.1a2.1 2.1 0 0 1 2.1-2.1H23z"
        fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" transform="scale(.98)" />
    </g>
    <g className={sinClase ? undefined : 'orbit-aterriza'} style={{ '--desde': angulo - 250 + 'deg', '--hasta': angulo + 'deg', transform: `rotate(${angulo}deg)`, transformBox: 'view-box', transformOrigin: '60px 60px' } as CSSProperties}>
      {!sinClase && progreso > 0 && progreso < 1 && <circle cx="60" cy="14" r="6.5" fill={tono} opacity=".35" className="orbit-dia-halo" />}
      <circle cx="60" cy="14" r="6.5" fill={sinClase ? '#C9973C' : tono} stroke={FONDO} strokeWidth="3" />
    </g>
  </svg>;
}

/** Texto editable de ubicación: ver · cambiar · quitar, o «+ Agregar». Sin texto libre sobre la persona: solo el lugar. */
function CampoUbicacion({ valor, agregar, alGuardar, deshabilitado, ayuda }: {
  valor: string | null; agregar: string; alGuardar: (v: string | null) => void; deshabilitado: boolean; ayuda?: string;
}) {
  const { vocabulario: voc } = useVocabulario();
  const [editando, establecerEditando] = useState(false);
  const [texto, establecerTexto] = useState(valor ?? '');
  const guardar = () => { const v = texto.trim(); establecerEditando(false); if (v !== (valor ?? '')) alGuardar(v || null); };
  if (editando) return <form className="orbit-aparece flex flex-col gap-2" onSubmit={(e) => { e.preventDefault(); guardar(); }}>
    <div className="flex items-center gap-2 rounded-2xl border border-[#CEDFD5] bg-white py-1 pl-3 pr-1 focus-within:border-[#28746B] focus-within:shadow-[0_0_0_4px_rgba(40,116,107,.12)]">
      <Icono className="h-4 w-4 shrink-0 text-[#8A958D]">{PIN}</Icono>
      <input autoFocus value={texto} maxLength={120} onChange={(e) => establecerTexto(e.target.value)} aria-label={agregar}
        placeholder={voc.aula + ', edificio o dirección'} autoComplete="off"
        className="min-h-11 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-[#9AA59D]" />
      <button type="submit" className={'min-h-10 shrink-0 rounded-xl bg-[#35695D] px-4 text-[13.5px] font-semibold text-white ' + foco}>Guardar</button>
    </div>
    {ayuda && <p className="px-1 text-[12px] text-[#8A958D]">{ayuda}</p>}
    <button type="button" onClick={() => establecerEditando(false)} className={'self-start min-h-9 rounded-lg px-1 text-[13px] font-semibold text-[#647168] ' + foco}>Cancelar</button>
  </form>;
  if (!valor) return <button type="button" disabled={deshabilitado} onClick={() => { establecerTexto(''); establecerEditando(true); }}
    className={'inline-flex min-h-11 items-center gap-2 self-start rounded-full px-3.5 text-[13.5px] font-semibold text-[#35695D] shadow-[inset_0_0_0_1.5px_#CFE0D7] hover:bg-[#EEF3EC] disabled:opacity-50 ' + foco}>
    <Icono>{PIN}</Icono>+ {agregar}
  </button>;
  return <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
    <span className="inline-flex min-h-9 items-center gap-1.5 pr-1 text-[14.5px] font-medium"><Icono className="h-4 w-4 text-[#8A958D]">{PIN}</Icono>{valor}</span>
    <button type="button" disabled={deshabilitado} onClick={() => { establecerTexto(valor); establecerEditando(true); }}
      className={'min-h-9 rounded-lg px-2 text-[13px] font-semibold text-[#35695D] disabled:opacity-50 ' + foco}>Cambiar</button>
    <button type="button" disabled={deshabilitado} onClick={() => alGuardar(null)}
      className={'min-h-9 rounded-lg px-2 text-[13px] font-semibold text-[#8A958D] hover:text-[#A34955] disabled:opacity-50 ' + foco}>Quitar</button>
  </div>;
}

function Seccion({ titulo, icono, i, children, tono = 'blanco' }: { titulo: string; icono: ReactNode; i: number; children: ReactNode; tono?: 'blanco' | 'suave' }) {
  return <section className={'orbit-aparece flex flex-col gap-3 rounded-[22px] p-4 ' + (tono === 'blanco' ? 'bg-white shadow-[inset_0_0_0_1px_#E6EAE2]' : 'bg-[#F1F5EF]')}
    style={{ '--i': i + 4 } as CSSProperties}>
    <h3 className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.1em] text-[#7A847D]"><Icono className="h-[15px] w-[15px]">{icono}</Icono>{titulo}</h3>
    {children}
  </section>;
}

/**
 * Detalles de una clase (v2.19): se abre desde la tarjeta (Tu día o Semana). La tarjeta «se estira» hasta ser la hoja
 * (un fantasma del color de la materia viaja de un rectángulo al otro), la órbita se dibuja y el satélite aterriza en
 * el punto de la clase. Al cerrar, vuelve a su tarjeta. Con «reducir movimiento», solo aparece.
 */
export default function DetalleClase() {
  const { vocabulario: voc, f } = useVocabulario();
  const router = useRouter();
  const enLinea = useEnLinea();
  const ahora = useAhora();
  const dialogo = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const fantasma = useRef<HTMLDivElement>(null);
  const cerrando = useRef(false);
  // La tarjeta de origen va en un ref (se esconde mientras la hoja está abierta y la hoja vuelve a ella al cerrar).
  const tarjeta = useRef<HTMLElement | null>(null);
  const [abierta, establecerAbierta] = useState<AbrirClase | null>(null);
  const [datos, establecerDatos] = useState<DatosClase | null>(null);
  const [error, establecerError] = useState<string | null>(null);
  const [aviso, establecerAviso] = useState<string | null>(null);
  const [guardado, establecerGuardado] = useState(0);

  useEffect(() => {
    const abrir = (e: Event) => {
      if (cerrando.current) return;
      establecerDatos(null);
      establecerError(null);
      establecerAviso(null);
      const detalle = (e as CustomEvent<AbrirClase>).detail;
      tarjeta.current = detalle.desde;
      establecerAbierta(detalle);
    };
    window.addEventListener(ABRIR_CLASE, abrir);
    return () => window.removeEventListener(ABRIR_CLASE, abrir);
  }, []);

  useEffect(() => {
    if (!abierta) return;
    const abortar = new AbortController();
    leerClase(abierta.claseId, abierta.fecha, abortar.signal)
      .then(establecerDatos)
      .catch((e: unknown) => { if (!abortar.signal.aborted) establecerError(mensajeError(e, 'No pude abrir los detalles.')); });
    return () => abortar.abort();
  }, [abierta]);

  useEffect(() => {
    if (!guardado) return;
    const t = setTimeout(() => establecerGuardado(0), 1600);
    return () => clearTimeout(t);
  }, [guardado]);

  // Abrir: la tarjeta se estira hasta la hoja.
  useLayoutEffect(() => {
    const d = dialogo.current, p = panel.current, g = fantasma.current;
    if (!abierta || !d || !p || !g) return;
    if (!d.open) d.showModal();
    const desde = tarjeta.current?.isConnected ? tarjeta.current : null;
    const origen = desde?.getBoundingClientRect();
    if (reducir() || !origen || !origen.width) {
      p.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: reducir() ? 160 : 340, easing: 'cubic-bezier(.2,.9,.25,1)' });
      return;
    }
    esconder(desde, true);
    const destino = p.getBoundingClientRect();
    const caja = (r: DOMRect) => ({ top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' });
    g.style.display = 'block';
    const viaje = g.animate([
      { ...caja(origen), borderRadius: '14px', backgroundColor: mezclar(abierta.color, '#ffffff', 0.24), opacity: 1 },
      { backgroundColor: mezclar(abierta.color, FONDO, 0.16), offset: 0.5 }, // el color de la materia dura mientras viaja
      { ...caja(destino), borderRadius: '28px', backgroundColor: FONDO, opacity: 1, offset: 0.82 },
      { ...caja(destino), borderRadius: '28px', backgroundColor: FONDO, opacity: 0 },
    ], { duration: 620, easing: 'cubic-bezier(.22,.95,.3,1)', fill: 'forwards' });
    p.animate([{ opacity: 0, transform: 'scale(.985)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 340, easing: 'ease-out', fill: 'backwards' });
    viaje.onfinish = () => { g.style.display = ''; };
    return () => viaje.cancel();
  }, [abierta]);

  // Cerrar: la hoja vuelve a su tarjeta (si sigue en pantalla); si no, baja y se va.
  function cerrar() {
    const d = dialogo.current, p = panel.current, g = fantasma.current;
    if (!abierta || !d || !p || !g || cerrando.current) return;
    cerrando.current = true;
    const desde = tarjeta.current;
    const terminar = () => {
      esconder(desde, false);
      tarjeta.current = null;
      g.style.display = '';
      d.classList.remove('cerrando');
      d.close();
      establecerAbierta(null);
      cerrando.current = false;
    };
    d.classList.add('cerrando');
    const destino = desde?.isConnected ? desde.getBoundingClientRect() : null;
    const visible = destino && destino.width > 0 && destino.bottom > 0 && destino.top < window.innerHeight;
    if (reducir() || !visible) {
      p.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(28px)' }], { duration: reducir() ? 140 : 240, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' }).onfinish = terminar;
      return;
    }
    const origen = p.getBoundingClientRect();
    const caja = (r: DOMRect) => ({ top: r.top + 'px', left: r.left + 'px', width: r.width + 'px', height: r.height + 'px' });
    g.style.display = 'block';
    p.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-in', fill: 'forwards' });
    g.animate([
      { ...caja(origen), borderRadius: '28px', backgroundColor: FONDO, opacity: 1 },
      { ...caja(destino!), borderRadius: '14px', backgroundColor: mezclar(abierta.color, '#ffffff', 0.24), opacity: 1, offset: 0.9 },
      { ...caja(destino!), borderRadius: '14px', backgroundColor: mezclar(abierta.color, '#ffffff', 0.24), opacity: 0 },
    ], { duration: 420, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }).onfinish = terminar;
  }

  // ── Guardar (se ve al instante; si falla, vuelve atrás) ──
  async function cambiarSesion(cambio: { notas?: Nota[]; ubicacion?: string | null; sinClase?: boolean }) {
    if (!datos || !abierta) return;
    const antes = datos.sesion;
    const base: SesionClase = antes ?? { notas: [], ubicacion: null, sinClase: false, mapa: null };
    establecerDatos({ ...datos, sesion: { ...base, ...cambio, mapa: 'ubicacion' in cambio ? null : base.mapa } });
    establecerAviso(null);
    try {
      const sesion = await guardarSesion(abierta.claseId, { fecha: datos.fecha, ...cambio });
      establecerDatos((d) => d && { ...d, sesion });
      establecerGuardado((n) => n + 1);
    } catch (e) {
      establecerDatos((d) => d && { ...d, sesion: antes });
      establecerAviso(mensajeError(e, 'No pude guardar el cambio.'));
    }
  }
  async function cambiarClase(cambio: { notas?: Nota[]; ubicacion?: string | null }) {
    if (!datos || !abierta) return;
    const antes = datos.clase;
    establecerDatos({ ...datos, clase: { ...antes, ...cambio, mapa: 'ubicacion' in cambio ? null : antes.mapa } });
    establecerAviso(null);
    try {
      await guardarClase(abierta.claseId, cambio);
      if ('ubicacion' in cambio) { // el enlace al mapa lo decide el back
        const nuevo = await leerClase(abierta.claseId, datos.fecha);
        establecerDatos((d) => d && { ...d, clase: { ...d.clase, mapa: nuevo.clase.mapa } });
      }
      establecerGuardado((n) => n + 1);
    } catch (e) {
      establecerDatos((d) => d && { ...d, clase: antes });
      establecerAviso(mensajeError(e, 'No pude guardar el cambio.'));
    }
  }

  // ── Lo que se ve (de la tarjeta mientras llegan los datos) ──
  const color = datos?.clase.materia?.color ?? abierta?.color ?? '#80ACC3';
  const titulo = datos?.clase.titulo ?? abierta?.titulo ?? '';
  const hi = datos?.clase.horaInicio || abierta?.horaInicio || '00:00', hf = datos?.clase.horaFin || abierta?.horaFin || '00:00';
  const fecha = abierta?.fecha ?? '';
  const sesion = datos?.sesion ?? null;
  const sinClase = !!sesion?.sinClase;
  const ubicacionDia = sesion?.ubicacion ?? null;
  const ubicacion = ubicacionDia ?? datos?.clase.ubicacion ?? abierta?.ubicacion ?? null;
  const mapa = ubicacionDia ? sesion?.mapa ?? null : datos?.clase.mapa ?? null;
  const hoy = diaEnBolivia(ahora), m = minutoBolivia(ahora);
  const ini = aMinutos(hi), fin = aMinutos(hf);
  const progreso = fecha < hoy ? 1 : fecha > hoy ? 0 : Math.max(0, Math.min(1, (m - ini) / Math.max(1, fin - ini)));
  const estado = sinClase ? { texto: f.sinClase + ' · tiempo libre', tono: 'ambar' as const }
    : fecha === hoy
      ? m < ini ? { texto: 'Empieza en ' + duracion(ini - m), tono: 'suave' as const }
        : m < fin ? { texto: 'Ahora · quedan ' + duracion(fin - m), tono: 'vivo' as const } : { texto: 'Terminó', tono: 'apagado' as const }
      : fecha > hoy ? { texto: cuantoFalta(hoy, fecha) === 'mañana' ? 'Mañana' : 'Dentro de ' + cuantoFalta(hoy, fecha).replace('en ', ''), tono: 'suave' as const }
        : { texto: 'Ya pasó', tono: 'apagado' as const };
  const nombreMateria = datos?.clase.materia?.nombre ?? titulo;
  const soloLectura = !enLinea;

  return <dialog ref={dialogo} aria-labelledby="clase-titulo"
    onCancel={(e) => { e.preventDefault(); cerrar(); }} onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}
    className="orbit-clase fixed inset-0 m-0 flex h-full max-h-none w-full max-w-none items-end justify-center overflow-hidden border-0 bg-transparent p-2 text-[#263D34] [&:not([open])]:hidden md:items-center md:p-6">
    <div ref={fantasma} aria-hidden="true" className="pointer-events-none fixed hidden shadow-[0_24px_60px_-20px_rgba(20,46,39,.45)]" />
    {abierta && <div ref={panel} className="relative flex max-h-[calc(100dvh-1rem)] w-full flex-col overflow-hidden rounded-[28px] bg-[#FAFBF7] shadow-[0_24px_60px_-20px_rgba(20,46,39,.45)] md:max-h-[min(780px,calc(100dvh-3rem))] md:max-w-[460px]">

      {/* ── Cabecera: el color de la materia, la órbita y el tiempo ── */}
      <header className="relative shrink-0 overflow-hidden px-5 pb-4 pt-4"
        style={{ background: `radial-gradient(130% 100% at 100% 0%, ${mezclar(color, '#ffffff', sinClase ? 0.12 : 0.4)} 0%, ${mezclar(color, FONDO, sinClase ? 0.05 : 0.14)} 58%, ${FONDO} 100%)` }}>
        <div aria-hidden="true" className="mx-auto mb-2 h-1 w-10 rounded-full bg-[#263D34]/15 md:hidden" />
        <div className="pointer-events-none absolute -right-5 top-12 h-[132px] w-[132px]"><Orbita color={color} progreso={progreso} sinClase={sinClase} /></div>
        <button type="button" onClick={cerrar} aria-label="Cerrar"
          className={'absolute right-3 top-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-white/70 text-[#4C5A51] backdrop-blur hover:bg-white ' + foco}>
          <svg aria-hidden="true" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
        </button>

        <div className="relative pr-[112px]">
          <p className="orbit-aparece text-[11.5px] font-bold uppercase tracking-[0.14em]" style={{ color: sinClase ? '#916820' : fuerte(color) }}>
            Clase · {fecha && diaCorto(fecha)}
          </p>
          <h2 id="clase-titulo" className={'orbit-aparece mt-1 text-[23px] font-bold leading-[1.15] tracking-[-0.02em] ' + (sinClase ? 'text-[#8A958D] line-through decoration-[#C9973C]/60 decoration-2' : '')}
            style={{ '--i': 1 } as CSSProperties}>{titulo}</h2>
          <p className="orbit-aparece mt-1.5 text-[14.5px] tabular-nums text-[#4C5A51]" style={{ '--i': 2 } as CSSProperties}>
            {hi}–{hf} <span className="text-[#8A958D]">· {duracion(fin - ini)}</span>
          </p>
          <p className="orbit-aparece mt-2.5" style={{ '--i': 3 } as CSSProperties}>
            <span className={'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12.5px] font-bold ' + (
              estado.tono === 'ambar' ? 'bg-[#FCF2DE] text-[#7A5A1C]' : estado.tono === 'vivo' ? 'bg-white text-[#1F5D50]' : estado.tono === 'apagado' ? 'bg-[#263D34]/[.06] text-[#647168]' : 'bg-white/70 text-[#35695D]')}
              style={estado.tono === 'vivo' ? { color: fuerte(color) } : undefined}>
              {estado.tono === 'vivo' && <span aria-hidden="true" className="relative h-2 w-2"><span className="orbit-dia-halo absolute inset-0 rounded-full" style={{ background: color }} /><span className="absolute inset-0 rounded-full" style={{ background: color }} /></span>}
              {estado.texto}
            </span>
          </p>
        </div>

        {(ubicacion || mapa) && <div className="orbit-aparece relative mt-3.5 flex flex-wrap items-center gap-2" style={{ '--i': 4 } as CSSProperties}>
          <span className="inline-flex min-h-9 items-center gap-1.5 text-[14px] font-medium text-[#263D34]">
            <Icono className="h-4 w-4" >{PIN}</Icono>{ubicacion}
            {ubicacionDia && <span className="rounded-full bg-[#FCF2DE] px-2 py-0.5 text-[11px] font-bold text-[#7A5A1C]">solo este día</span>}
          </span>
          {mapa && <a href={mapa} target="_blank" rel="noopener noreferrer"
            className={'inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3 text-[13px] font-semibold shadow-[0_1px_3px_rgba(38,61,52,.12)] hover:bg-[#F6F8F3] ' + foco} style={{ color: fuerte(color) }}>
            <Icono className="h-[15px] w-[15px]"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Z" /><path d="M9 4v14M15 6v14" /></Icono>Ver en el mapa
          </a>}
        </div>}
        {/* «Guardado» flota en la cabecera: no empuja nada */}
        {guardado > 0 && <span role="status" className="orbit-pop absolute bottom-3 right-4 inline-flex items-center gap-1 rounded-full bg-white/85 px-2.5 py-1 text-[12px] font-semibold text-[#1F5D50] shadow-[0_1px_3px_rgba(38,61,52,.12)]">
          <Icono className="h-3.5 w-3.5"><path d="m5 12.5 4.5 4.5L19 7.5" /></Icono>Guardado
        </span>}
      </header>

      {/* ── Cuerpo ── */}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-[calc(env(safe-area-inset-bottom)+14px)] pt-1">
        <div className="flex flex-col gap-2.5">
          {soloLectura && <div className="flex min-h-6 items-center px-2"><NecesitasInternet /></div>}
          {aviso && <p role="status" className="mx-2 rounded-2xl bg-[#FCF2DE] px-3.5 py-2.5 text-[13px] text-[#4A3810]">{aviso}</p>}

          {!datos && !error && <div aria-hidden="true" className="flex flex-col gap-2.5">
            {[96, 180, 150].map((h, i) => <div key={i} className="animate-pulse rounded-[22px] bg-[#EEF1EA] motion-reduce:animate-none" style={{ height: h, animationDelay: i * 120 + 'ms' }} />)}
          </div>}
          {error && <p role="alert" className="mx-2 rounded-2xl bg-white px-4 py-3 text-sm text-[#647168] shadow-[inset_0_0_0_1px_#E6EAE2]">{error}</p>}

          {datos && <>
            {datos.proximas.length > 0 && <Seccion i={0} titulo="Lo que viene" tono="suave"
              icono={<path d="M4 12h12m0 0-4-4m4 4-4 4M20 5v14" />}>
              <ul className="-mx-1 flex flex-col">
                {datos.proximas.map((p, i) => {
                  const dia = diaEnBolivia(p.fechaLimite);
                  return <li key={p.id} className="orbit-aparece" style={{ '--i': i + 5 } as CSSProperties}>
                    <button type="button" onClick={() => { cerrar(); router.push(`/semana?dia=${dia}&tarea=${encodeURIComponent(p.id)}`); }}
                      className={'flex min-h-12 w-full items-center gap-3 rounded-2xl px-2 text-left transition-colors hover:bg-white ' + foco}>
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-white" style={{ color: fuerte(color) }}>
                        <IconoHito tipo={tipoHito(p.tipo)} className="h-3.5 w-3.5" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[14.5px] font-semibold">{p.titulo}</span>
                        <span className="block text-[12.5px] tabular-nums text-[#647168]">{diaCorto(dia)}{p.horaDefinida ? ' · ' + formatoHora.format(p.fechaLimite) : ''}</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[12px] font-bold text-[#4C5A51]">{cuantoFalta(hoy, dia)}</span>
                    </button>
                  </li>;
                })}
              </ul>
            </Seccion>}

            <Seccion i={1} titulo={`${f.soloEsta} · ${diaCorto(datos.fecha)}`}
              icono={<><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /><circle cx="12" cy="15" r="1.3" fill="currentColor" /></>}>
              <div className="-mx-2">
                <Interruptor titulo={f.noHayClase} detalle={sinClase ? `Ese rato queda libre para ${voc.estudiar.toLowerCase()}.` : `Si se suspendió, ese rato queda libre para ${voc.estudiar.toLowerCase()}.`}
                  activo={sinClase} deshabilitado={soloLectura} alCambiar={() => void cambiarSesion({ sinClase: !sinClase })} />
              </div>
              <div className={'flex flex-col gap-3 transition-opacity ' + (sinClase ? 'opacity-50' : '')}>
                <NotasBorrador etiqueta="Notas de este día" vacio="Nada para este día todavía." titulo={titulo} deIA={false} deshabilitado={soloLectura}
                  notas={sesion?.notas ?? []} cambiar={(notas) => void cambiarSesion({ notas })} />
                <div className="flex flex-col gap-1.5">
                  <p className="text-xs font-medium text-[#647168]">{voc.aula} de este día</p>
                  <CampoUbicacion key={'s' + (ubicacionDia ?? '')} valor={ubicacionDia} agregar={f.otraAula + ' solo este día'} deshabilitado={soloLectura}
                    ayuda={`Solo cambia este día; ${f.lasDemas} siguen igual.`} alGuardar={(v) => void cambiarSesion({ ubicacion: v })} />
                </div>
              </div>
            </Seccion>

            <Seccion i={2} titulo={`${f.todasLasClases} de ${nombreMateria}`}
              icono={<><path d="M4 7h16M4 12h16M4 17h10" /></>}>
              <NotasBorrador etiqueta={'Notas de ' + f.laMateria} vacio={f.vacioNotasMateria} titulo={titulo} deIA={false} deshabilitado={soloLectura}
                notas={datos.clase.notas} cambiar={(notas) => void cambiarClase({ notas })} />
              <div className="flex flex-col gap-1.5">
                <p className="text-xs font-medium text-[#647168]">Ubicación</p>
                <CampoUbicacion key={'c' + (datos.clase.ubicacion ?? '')} valor={datos.clase.ubicacion} agregar="Agregar ubicación" deshabilitado={soloLectura}
                  ayuda={`Si es un lugar (no un código de ${voc.aula.toLowerCase()}), aparece «Ver en el mapa».`} alGuardar={(v) => void cambiarClase({ ubicacion: v })} />
              </div>
            </Seccion>
          </>}
        </div>
      </div>
    </div>}
  </dialog>;
}
