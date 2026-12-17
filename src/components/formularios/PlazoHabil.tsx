'use client';

import { useRef, useState } from 'react';
import { mensajeError } from '@/components/pwa/errorRed';

type Plazo = { fechaTexto: string; explicacion: string };

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const boton = 'grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-lg font-semibold text-[#35695D] shadow-[inset_0_0_0_1px_#DCE3D8] hover:bg-[#EEF3EC] disabled:opacity-40 ' + foco;

/**
 * «Vence en N días hábiles» (D30, modo profesional): GET /api/plazos/habiles salta fines de semana y feriados
 * de Bolivia (y el 14 de septiembre de Cochabamba) y pone esa fecha en el campo de fecha del formulario.
 */
export default function PlazoHabil({ alElegir }: { alElegir: (fecha: string) => void }) {
  const [dias, establecerDias] = useState<number | null>(null);
  const [plazo, establecerPlazo] = useState<Plazo | null>(null);
  const [error, establecerError] = useState<string | null>(null);
  const ultima = useRef(0);

  async function cambiar(n: number) {
    if (!Number.isFinite(n)) return;
    const nuevo = Math.min(60, Math.max(1, Math.round(n)));
    establecerDias(nuevo);
    establecerError(null);
    const esta = ++ultima.current;
    try {
      const respuesta = await fetch('/api/plazos/habiles?departamento=cochabamba&dias=' + nuevo);
      const datos: { fecha?: string; fechaTexto?: string; explicacion?: string; error?: string } | null = await respuesta.json().catch(() => null);
      if (esta !== ultima.current) return;
      if (!respuesta.ok || !datos?.fecha) throw new Error(datos?.error ?? 'No se pudo calcular la fecha.');
      establecerPlazo({ fechaTexto: datos.fechaTexto ?? '', explicacion: datos.explicacion ?? '' });
      alElegir(datos.fecha.slice(0, 10));
    } catch (e) {
      if (esta !== ultima.current) return;
      establecerPlazo(null);
      establecerError(mensajeError(e, 'No se pudo calcular la fecha.'));
    }
  }

  return <div className="mt-2 rounded-2xl bg-[#F3F6F0] px-3 py-2.5">
    <p className="text-xs font-semibold text-[#647168]">Vence en</p>
    <div className="mt-1.5 flex items-center gap-2 text-sm">
      <button type="button" aria-label="Un día hábil menos" disabled={!dias || dias <= 1} onClick={() => void cambiar((dias ?? 2) - 1)} className={boton}>−</button>
      <input type="number" inputMode="numeric" min={1} max={60} value={dias ?? ''} placeholder="–" aria-label="Días hábiles"
        onChange={(e) => { if (e.target.value) void cambiar(Number(e.target.value)); }}
        className={'h-11 w-14 rounded-xl border border-[#DCE3D8] bg-white text-center font-semibold tabular-nums ' + foco} />
      <button type="button" aria-label="Un día hábil más" disabled={dias !== null && dias >= 60} onClick={() => void cambiar((dias ?? 0) + 1)} className={boton}>+</button>
      <span className="font-medium">días hábiles</span>
    </div>
    <div aria-live="polite">
      {plazo && <p className="mt-1.5 text-sm font-semibold text-[#1F5D50]">Vence el {plazo.fechaTexto}</p>}
      {plazo?.explicacion && <p className="mt-0.5 text-xs leading-5 text-[#647168]">{plazo.explicacion}</p>}
      {error && <p className="mt-1.5 text-xs leading-5 text-[#647168]">{error}</p>}
    </div>
  </div>;
}
