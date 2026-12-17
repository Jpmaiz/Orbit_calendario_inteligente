'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

/**
 * Perfil de un vistazo: cada tarjeta muestra UN dato. Aparecen una tras otra con calma y, al tocar una, crece
 * hasta convertirse en su hoja (transformación de contenedor, sin rebote). Así el Perfil deja de ser una lista larga:
 * lo esencial se ve y el detalle se abre cuando lo pides (divulgación progresiva).
 */
export type Burbuja = {
  id: string;
  titulo: string;
  valor: string;
  icono: ReactNode;
  /** Color de la burbuja (fondo suave) y de su ícono */
  tono: { fondo: string; tinta: string };
  /** Puntos de color bajo el valor (p. ej. las materias) */
  puntos?: string[];
  contenido: () => ReactNode;
  /** false = no va en el anillo: se abre desde el centro (p. ej. el modo) */
  enAnillo?: boolean;
};

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';

function reducirMovimiento() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Hoja que nace de la burbuja tocada y vuelve a ella al cerrarse. */
function HojaBurbuja({ burbuja, origen, alCerrar }: { burbuja: Burbuja; origen: DOMRect; alCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const cuerpo = useRef<HTMLDivElement>(null);
  const cerrando = useRef(false);

  function desde(d: HTMLDialogElement) {
    const caja = d.getBoundingClientRect();
    const dx = origen.left + origen.width / 2 - (caja.left + caja.width / 2);
    const dy = origen.top + origen.height / 2 - (caja.top + caja.height / 2);
    return `translate(${dx}px, ${dy}px) scale(${origen.width / caja.width}, ${origen.height / caja.height})`;
  }

  useEffect(() => {
    const d = dialogo.current;
    if (!d) return;
    d.showModal();
    if (reducirMovimiento()) return;
    const animaciones = [
      d.animate([
        { transform: desde(d), borderRadius: '24px', opacity: 0 },
        { transform: 'none', borderRadius: '30px 30px 0 0', opacity: 1 },
      ], { duration: 420, easing: 'cubic-bezier(.05, .7, .1, 1)' }),
      cuerpo.current?.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }],
        { duration: 240, delay: 140, easing: 'cubic-bezier(.05, .7, .1, 1)', fill: 'backwards' }),
    ];
    // Si el efecto se repite (modo estricto en desarrollo), la hoja no arranca desde una medida ya transformada
    return () => animaciones.forEach((a) => a?.cancel());
    // Solo al abrir: la burbuja de origen no cambia mientras la hoja está abierta
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function cerrar() {
    const d = dialogo.current;
    if (!d || cerrando.current) return;
    cerrando.current = true;
    if (reducirMovimiento()) { d.close(); return; }
    d.getAnimations().forEach((x) => x.cancel());
    const a = d.animate([
      { transform: 'none', borderRadius: '30px 30px 0 0', opacity: 1 },
      { transform: desde(d), borderRadius: '24px', opacity: 0 },
    ], { duration: 240, easing: 'cubic-bezier(.3, 0, .8, .15)', fill: 'forwards' });
    a.onfinish = () => d.close();
  }

  return <dialog ref={dialogo} aria-label={burbuja.titulo} onClose={alCerrar}
    onCancel={(e) => { e.preventDefault(); cerrar(); }}
    onClick={(e) => { if (e.target === e.currentTarget) cerrar(); }}
    className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[88dvh] w-full max-w-xl overflow-y-auto overscroll-contain rounded-t-[30px] bg-[#F6F7F2] p-0 text-[#263D34] shadow-[0_-20px_50px_-20px_rgba(20,46,39,.45)] backdrop:bg-[#142E27]/40 [overflow-wrap:anywhere]">
    <div className="sticky top-0 z-10 flex items-center justify-between bg-[#F6F7F2]/95 px-4 pb-2 pt-3 backdrop-blur">
      <span aria-hidden="true" className="absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-[#D5DBD0]" />
      <span className="mt-2 inline-flex items-center gap-2 text-[12.5px] font-semibold uppercase tracking-[0.12em] text-[#8A958D]">
        <span aria-hidden="true" className="grid h-7 w-7 place-items-center rounded-full" style={{ background: burbuja.tono.fondo, color: burbuja.tono.tinta }}>{burbuja.icono}</span>
        Tu perfil
      </span>
      <button type="button" onClick={cerrar} aria-label="Cerrar"
        className={'mt-1 grid h-11 w-11 place-items-center rounded-full bg-white text-[#647168] shadow-[inset_0_0_0_1px_#E3E8DE] hover:text-[#263D34] ' + foco}>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
      </button>
    </div>
    <div ref={cuerpo} className="flex flex-col gap-3 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-1">
      {burbuja.contenido()}
    </div>
  </dialog>;
}

export default function OrbitaPerfil({ cabecera, burbujas }: {
  cabecera: (abrir: (id: string, desde: HTMLElement) => void) => ReactNode; burbujas: Burbuja[];
}) {
  const [abierta, establecerAbierta] = useState<{ id: string; origen: DOMRect } | null>(null);
  const burbuja = abierta ? burbujas.find((b) => b.id === abierta.id) ?? null : null;
  const visibles = burbujas.filter((b) => b.enAnillo !== false);

  /** Toque: de la tarjeta nace su hoja (la tarjeta solo se hunde un poco al presionar). */
  function abrir(id: string, desde: HTMLElement) {
    establecerAbierta({ id, origen: desde.getBoundingClientRect() });
  }

  return <section aria-label="Tu perfil de un vistazo" className="flex flex-col gap-3">
    {cabecera(abrir)}
    <ul className="grid grid-cols-2 gap-3">
      {visibles.map((b, i) => <li key={b.id} className="orbit-burbuja" style={{ '--i': i + 1 } as CSSProperties}>
        <button type="button" aria-haspopup="dialog" aria-label={`${b.titulo}: ${b.valor}. Ver más`} onClick={(e) => abrir(b.id, e.currentTarget)}
          className={'flex min-h-[118px] w-full flex-col justify-between gap-3 rounded-3xl bg-white px-4 pb-4 pt-3.5 text-left shadow-[inset_0_0_0_1px_#E3E8DE] transition-transform duration-200 ease-out hover:-translate-y-0.5 active:scale-[.98] ' + foco}>
          <span className="flex w-full items-center justify-between gap-2">
            <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-[10px]" style={{ background: b.tono.fondo, color: b.tono.tinta }}>{b.icono}</span>
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="#8A958D" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="M7 17 17 7M9 7h8v8" /></svg>
          </span>
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-[21px] font-bold leading-tight tracking-[-0.02em] text-[#263D34]">{b.valor}</span>
            <span className="line-clamp-2 text-[13px] leading-snug text-[#647168]">{b.titulo}</span>
            {!!b.puntos?.length && <span aria-hidden="true" className="mt-1.5 flex gap-1">
              {b.puntos.slice(0, 7).map((c, k) => <span key={k} className="h-2 w-2 rounded-full" style={{ backgroundColor: c }} />)}
            </span>}
          </span>
        </button>
      </li>)}
    </ul>
    {burbuja && abierta && <HojaBurbuja key={abierta.id} burbuja={burbuja} origen={abierta.origen} alCerrar={() => establecerAbierta(null)} />}
  </section>;
}
