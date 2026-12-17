'use client';

import { useEffect, useRef, useState } from 'react';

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
      const intervalo = Math.min(500, 2300 / resumen.length);
      resumen.forEach((_, i) => timers.push(setTimeout(() => establecerMarcadas(i + 1), intervalo * (i + 1))));
      timers.push(setTimeout(() => terminar.current(), Math.min(2500, intervalo * resumen.length + 200)));
    }
    const cambiar = () => { if (preferencia.matches) completar(); };
    preferencia.addEventListener('change', cambiar);
    return () => { limpiar(); preferencia.removeEventListener('change', cambiar); };
  }, [resumen]);

  return <section className="orbit-aparece space-y-6" aria-busy="true">
    <h1 ref={titulo} tabIndex={-1} className="text-[26px] font-semibold tracking-tight outline-none">Armando tu Orbit</h1>
    <ul aria-live="polite" aria-relevant="text" className="space-y-4">
      {resumen.map((frase, i) => <li key={i} className="flex gap-3 text-sm leading-6 text-[#647168]">
        <span aria-hidden="true" className="w-5 shrink-0 text-center font-semibold text-[#35695D]">{i < marcadas ? '✓' : '·'}</span>
        <span><span className="sr-only">{i < marcadas ? 'Listo: ' : 'Preparando: '}</span>{frase}</span>
      </li>)}
    </ul>
  </section>;
}
