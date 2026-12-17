'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Dodecaedro from '../marca/Dodecaedro';

export default function ArmandoInicio({ resumen, onTerminar }: { resumen: string[]; onTerminar: () => void }) {
  const [marcadas, establecerMarcadas] = useState(0);
  const titulo = useRef<HTMLHeadingElement>(null);
  const terminar = useRef(onTerminar);

  useEffect(() => { terminar.current = onTerminar; }, [onTerminar]);
  useEffect(() => {
    titulo.current?.focus();
    const preferencia = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timers: ReturnType<typeof setTimeout>[] = [];
    const limpiar = () => timers.forEach(clearTimeout);
    const completar = () => { limpiar(); establecerMarcadas(resumen.length); terminar.current(); };
    if (preferencia.matches || resumen.length === 0) {
      timers.push(setTimeout(completar, 0));
    } else {
      const intervalo = Math.min(500, 1800 / resumen.length);
      resumen.forEach((_, i) => timers.push(setTimeout(() => establecerMarcadas(i + 1), intervalo * (i + 1))));
      timers.push(setTimeout(() => terminar.current(), Math.min(2000, intervalo * resumen.length + 200)));
    }
    const cambiar = () => { if (preferencia.matches) completar(); };
    preferencia.addEventListener('change', cambiar);
    return () => { limpiar(); preferencia.removeEventListener('change', cambiar); };
  }, [resumen]);

  return <section className="orbit-paso space-y-7" aria-busy="true">
    <div className="flex flex-col items-center gap-4 pt-2 text-center">
      <span aria-hidden="true" className="grid h-16 w-16 place-items-center rounded-[22px] bg-[#E3EEE6] text-[#35695D]">
        <Dodecaedro girando rapido className="h-10 w-10" />
      </span>
      <h1 ref={titulo} tabIndex={-1} className="text-[26px] font-semibold tracking-tight outline-none">Armando tu Orbit</h1>
    </div>
    <ul aria-live="polite" aria-relevant="text" className="space-y-3">
      {resumen.map((frase, i) => {
        const listo = i < marcadas;
        return <li key={i} style={{ '--i': i } as CSSProperties}
          className={'orbit-paso-item flex items-start gap-3 rounded-2xl px-3 py-2.5 text-sm leading-6 motion-safe:transition-colors motion-safe:duration-300 '
            + (listo ? 'bg-[#F1F5F0] text-[#263D34]' : 'text-[#8A958D]')}>
          <span aria-hidden="true" className={'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full motion-safe:transition-colors motion-safe:duration-300 '
            + (listo ? 'bg-[#35695D] text-white' : 'border border-[#D5DBD0] motion-safe:animate-pulse')}>
            {listo && <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path className="orbit-check" pathLength={1} d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
          </span>
          <span><span className="sr-only">{listo ? 'Listo: ' : 'Preparando: '}</span>{frase}</span>
        </li>;
      })}
    </ul>
  </section>;
}
