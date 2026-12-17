'use client';

import { useVocabulario } from '@/components/vocabulario/ProveedorVocabulario';
import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import Interruptor from './Interruptor';
import { useConsulta } from './useConsulta';
import { cambiarIncluye, crearEnlace, desconectar, leerCalendarioEstado, type EstadoCalendario, type Incluye } from './contratoCalendario';
import { abrirImportar, deshacerImportacion, leerImportaciones } from '../importar/contratoImportar';
import { esIPhone } from '../pwa/instalacion';
import { useEnLinea } from '../pwa/useEnLinea';
import NecesitasInternet from '../pwa/NecesitasInternet';
import CargaFallida from '../pwa/CargaFallida';
import { mensajeError } from '../pwa/errorRed';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const nada = () => () => {};
const esApple = () => esIPhone() || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints <= 1);
const esMac = () => /Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints <= 1;
const formatoFecha = new Intl.DateTimeFormat('es-BO', { timeZone: 'America/La_Paz', day: 'numeric', month: 'short' });
const trazo = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

function Icono({ children, className = 'h-[18px] w-[18px]' }: { children: ReactNode; className?: string }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className={className} {...trazo}>{children}</svg>;
}

const boton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-[13.5px] font-semibold transition-colors disabled:opacity-50 ' + foco;

/**
 * «Tu calendario» en el perfil:
 * - Orbit en tu calendario (v2.17): un enlace privado al que se suscribe Google, el iPhone u Outlook, con qué incluye.
 * - Traer de otro calendario (v2.18): abre la hoja de importar y muestra las últimas importaciones con «Deshacer».
 */
export default function TuCalendario({ style }: { style?: CSSProperties }) {
  const { vocabulario: v } = useVocabulario();
  const enLinea = useEnLinea();
  const consulta = useConsulta('/api/calendario', leerCalendarioEstado);
  const historial = useConsulta('/api/importar', leerImportaciones);
  const apple = useSyncExternalStore(nada, esApple, () => false);
  const mac = useSyncExternalStore(nada, esMac, () => false);
  const [local, establecerLocal] = useState<EstadoCalendario | null>(null);
  const [trabajando, establecerTrabajando] = useState(false);
  const [confirmar, establecerConfirmar] = useState<'cambiar' | 'desconectar' | null>(null);
  const [copiado, establecerCopiado] = useState(false);
  const [mensaje, establecerMensaje] = useState<string | null>(null);
  const [deshaciendo, establecerDeshaciendo] = useState<{ id: string; paso: 'confirmar' | 'enviando' } | null>(null);
  const estado = local ?? consulta.carga?.datos ?? null;
  const apagado = !enLinea || trabajando;

  async function hacer(accion: () => Promise<EstadoCalendario | null>) {
    establecerTrabajando(true);
    establecerMensaje(null);
    try {
      const nuevo = await accion();
      if (nuevo) establecerLocal(nuevo);
      establecerConfirmar(null);
    } catch (e) {
      establecerMensaje(mensajeError(e, 'No se pudo completar.'));
    } finally {
      establecerTrabajando(false);
    }
  }

  function alternar(clave: keyof Incluye) {
    if (!estado) return;
    const valor = !estado.incluye[clave];
    const antes = estado;
    establecerLocal({ ...estado, incluye: { ...estado.incluye, [clave]: valor } });
    cambiarIncluye({ [clave]: valor }).catch((e: unknown) => { establecerLocal(antes); establecerMensaje(mensajeError(e, 'No pude guardar el cambio.')); });
  }

  async function copiar(url: string) {
    try {
      await navigator.clipboard.writeText(url);
      establecerCopiado(true);
      setTimeout(() => establecerCopiado(false), 2200);
    } catch {
      establecerMensaje('No pude copiar el enlace. Inténtalo de nuevo.');
    }
  }

  async function deshacer(id: string) {
    establecerDeshaciendo({ id, paso: 'enviando' });
    try {
      await deshacerImportacion(id); // avisa a la agenda: el historial se vuelve a pedir solo
    } catch (e) {
      establecerMensaje(mensajeError(e, 'No se pudo deshacer.'));
    } finally {
      establecerDeshaciendo(null);
    }
  }

  const enlaces = estado?.activo ? estado.enlaces : null;
  const botonGoogle = enlaces && <a key="g" href={enlaces.google} target="_blank" rel="noopener noreferrer" aria-disabled={!enLinea}
    className={boton + (apple ? ' bg-white text-[#263D34] shadow-[inset_0_0_0_1px_#DCE3D8] hover:bg-[#F6F8F3]' : ' bg-[#35695D] text-white hover:bg-[#2D5C51]') + (enLinea ? '' : ' pointer-events-none opacity-50')}>
    <Icono><rect x="3.5" y="5" width="17" height="15" rx="3" /><path d="M3.5 10h17M8.5 3v4M15.5 3v4" /></Icono>Agregar a Google Calendar
  </a>;
  const botonApple = enlaces && <button key="a" type="button" disabled={!enLinea} onClick={() => { location.href = enlaces.webcal; }}
    className={boton + (apple ? ' bg-[#35695D] text-white hover:bg-[#2D5C51]' : ' bg-white text-[#263D34] shadow-[inset_0_0_0_1px_#DCE3D8] hover:bg-[#F6F8F3]')}>
    <Icono><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></Icono>{mac ? 'Agregar al Calendario de la Mac' : 'Agregar al iPhone'}
  </button>;

  return <section aria-labelledby="perfil-calendario" style={style}
    className="orbit-aparece col-span-2 flex flex-col gap-4 rounded-[28px] bg-white p-[18px] shadow-[inset_0_0_0_1px_#E3E8DE]">
    <h2 id="perfil-calendario" className="px-0.5 text-base font-bold">Tu calendario</h2>

    {/* ── Orbit en tu calendario ── */}
    {consulta.carga?.error && <CargaFallida texto="No pude cargar tu calendario." recargar={consulta.recargar} className="px-0.5" />}
    {estado && !estado.activo && <div className="flex flex-col gap-3 rounded-[22px] p-4" style={{ background: 'linear-gradient(140deg, #E3EEDD, #F4F8F0 60%, #E2EEE8)' }}>
      <div className="flex items-start gap-3">
        <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-[#234F45] text-[#A9CDB9]">
          <Icono className="h-[22px] w-[22px]"><rect x="3.5" y="5" width="17" height="15" rx="3" stroke="#fff" /><path d="M3.5 10h17" stroke="#fff" /><circle cx="15.5" cy="15" r="2" fill="currentColor" stroke="none" /></Icono>
        </span>
        <div className="min-w-0">
          <p className="text-[15px] font-bold leading-snug">Ve Orbit en el calendario que ya usas</p>
          <p className="mt-0.5 text-[13px] leading-snug text-[#4C5A51]">{v.clases}, {v.examenes.toLowerCase()} y {v.bloques.toLowerCase()} en Google Calendar, el iPhone u Outlook. Se actualiza solo.</p>
        </div>
      </div>
      <button type="button" disabled={apagado} onClick={() => void hacer(crearEnlace)}
        className={boton + ' self-start bg-[#35695D] px-5 text-white hover:bg-[#2D5C51]'}>{trabajando ? 'Creando enlace…' : 'Ver Orbit en mi calendario'}</button>
    </div>}

    {enlaces && estado && <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2 px-0.5">
        <p className="text-[14.5px] font-semibold">Orbit en tu calendario</p>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E3EEE6] px-2.5 py-1 text-[12px] font-semibold text-[#1F5D50]">
          <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#35695D]" />Enlace activo
        </span>
      </div>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {apple ? [botonApple, botonGoogle] : [botonGoogle, botonApple]}
        <button type="button" disabled={!enLinea} onClick={() => void copiar(enlaces.url)}
          className={boton + ' text-[#35695D] hover:bg-[#EEF3EC]'}>
          <Icono>{copiado ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : <><rect x="8" y="8" width="12" height="12" rx="2.5" /><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8" /></>}</Icono>
          <span aria-live="polite">{copiado ? 'Enlace copiado' : 'Copiar enlace'}</span>
        </button>
      </div>

      <div className="flex flex-col">
        <p className="px-3.5 pb-1 pt-1 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-[#8A958D]">Qué incluye</p>
        <Interruptor titulo={v.clases} activo={estado.incluye.clases} deshabilitado={apagado} alCambiar={() => alternar('clases')} />
        <Interruptor titulo={`${v.examenes}, entregas y eventos`} activo={estado.incluye.actividades} deshabilitado={apagado} alCambiar={() => alternar('actividades')} />
        <Interruptor titulo={v.bloques} activo={estado.incluye.estudio} deshabilitado={apagado} alCambiar={() => alternar('estudio')} />
      </div>

      {confirmar
        ? <div role="alertdialog" aria-labelledby="calendario-confirmar" className="orbit-aparece flex flex-col gap-2.5 rounded-2xl bg-[#FCF2DE] p-3.5">
          <p id="calendario-confirmar" className="text-[13.5px] leading-snug text-[#4A3810]">
            {confirmar === 'cambiar' ? 'El enlace anterior deja de funcionar; tendrás que volver a agregarlo.' : 'Tu calendario dejará de mostrar lo de Orbit.'}
          </p>
          <div className="flex gap-1.5">
            <button type="button" disabled={apagado} onClick={() => void hacer(confirmar === 'cambiar' ? crearEnlace
              : async () => { await desconectar(); return { activo: false, enlaces: null, incluye: estado.incluye }; })}
              className={boton + ' bg-[#4A3810] text-white'}>{trabajando ? 'Un momento…' : confirmar === 'cambiar' ? 'Cambiar enlace' : 'Desconectar'}</button>
            <button type="button" disabled={trabajando} onClick={() => establecerConfirmar(null)} className={boton + ' text-[#7A5A1C]'}>Cancelar</button>
          </div>
        </div>
        : <div className="flex flex-wrap items-center gap-x-1 px-1.5">
          <a href="/api/calendario/descargar" download aria-disabled={!enLinea}
            className={'inline-flex min-h-11 items-center rounded-lg px-2 text-[13px] font-semibold text-[#35695D] underline-offset-4 hover:underline ' + foco + (enLinea ? '' : ' pointer-events-none opacity-50')}>Descargar .ics</a>
          <span aria-hidden="true" className="text-[#C2CAC4]">·</span>
          <button type="button" disabled={apagado} onClick={() => establecerConfirmar('cambiar')}
            className={'min-h-11 rounded-lg px-2 text-[13px] font-semibold text-[#647168] hover:text-[#263D34] disabled:opacity-50 ' + foco}>Cambiar enlace</button>
          <span aria-hidden="true" className="text-[#C2CAC4]">·</span>
          <button type="button" disabled={apagado} onClick={() => establecerConfirmar('desconectar')}
            className={'min-h-11 rounded-lg px-2 text-[13px] font-semibold text-[#647168] hover:text-[#A34955] disabled:opacity-50 ' + foco}>Desconectar</button>
        </div>}
      <p className="px-1.5 text-[12.5px] leading-snug text-[#8A958D]">Google tarda hasta un día en mostrar los cambios.</p>
    </div>}

    <div aria-hidden="true" className="h-px bg-[#EEF1EA]" />

    {/* ── Traer de otro calendario ── */}
    <button type="button" disabled={!enLinea} onClick={() => abrirImportar()}
      className={'group flex min-h-[64px] items-center gap-3 rounded-[20px] px-3.5 py-3 text-left shadow-[inset_0_0_0_1px_#DCE3D8] transition-colors hover:bg-[#F6F8F3] disabled:opacity-50 ' + foco}>
      <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-[13px] bg-[#EAF1EC] text-[#245B4C]">
        <Icono><path d="M12 4v11m0 0-4-4m4 4 4-4M5 15v4h14v-4" /></Icono>
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold">Traer de otro calendario</span>
        <span className="block text-[12.5px] text-[#647168]">Google, Moodle, Outlook o iCloud · revisas antes de traer</span>
      </span>
      <Icono className="h-4 w-4 shrink-0 text-[#8A958D] transition-transform group-hover:translate-x-0.5"><path d="m9 6 6 6-6 6" /></Icono>
    </button>

    {!!historial.carga?.datos?.length && <div className="flex flex-col gap-1">
      <p className="px-1.5 text-[12.5px] font-semibold uppercase tracking-[0.08em] text-[#8A958D]">Lo que trajiste</p>
      <ul className="flex flex-col">
        {historial.carga.datos.map((imp) => {
          const d = deshaciendo?.id === imp.id ? deshaciendo : null;
          return <li key={imp.id} className="flex min-h-12 items-center gap-2 rounded-xl px-1.5">
            <span className="min-w-0 flex-1">
              <span className={'block truncate text-[13.5px] font-medium ' + (imp.estado === 'deshecha' ? 'text-[#8A958D] line-through decoration-[#C2CAC4]' : '')}>{imp.fuente}</span>
              <span className="block text-[12px] tabular-nums text-[#8A958D]">
                {formatoFecha.format(imp.fecha).replace('.', '')} · {imp.estado === 'deshecha' ? 'deshecha' : `${imp.creados} ${imp.creados === 1 ? 'cosa' : 'cosas'}${imp.actualizados ? ` · ${imp.actualizados} al día` : ''}`}
              </span>
            </span>
            {imp.sePuedeDeshacer && <button type="button" disabled={!enLinea || d?.paso === 'enviando'}
              onClick={() => d?.paso === 'confirmar' ? void deshacer(imp.id) : establecerDeshaciendo({ id: imp.id, paso: 'confirmar' })}
              onBlur={() => { if (d?.paso === 'confirmar') establecerDeshaciendo(null); }}
              className={'min-h-11 shrink-0 rounded-full px-3 text-[13px] font-semibold disabled:opacity-50 ' + foco + ' ' +
                (d?.paso === 'confirmar' ? 'bg-[#FCF2DE] text-[#7A5A1C]' : 'text-[#647168] hover:bg-[#F1F5EF]')}>
              {d?.paso === 'enviando' ? 'Deshaciendo…' : d?.paso === 'confirmar' ? 'Sí, deshacer' : 'Deshacer'}
            </button>}
          </li>;
        })}
      </ul>
    </div>}

    <NecesitasInternet className="px-1" />
    {mensaje && <p role="status" className="px-1 text-[13px] leading-snug text-[#647168]">{mensaje}</p>}
  </section>;
}
