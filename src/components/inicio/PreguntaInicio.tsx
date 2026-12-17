'use client';

import { useId } from 'react';
import type { Pregunta } from '@/lib/usuarios/inicio';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const opcion = 'flex min-h-12 w-full cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm leading-6 transition-colors has-focus-visible:ring-2 has-focus-visible:ring-[#28746B] has-disabled:cursor-not-allowed has-disabled:opacity-50 ';

export default function PreguntaInicio({ pregunta, valor, deshabilitado, onCambiar }: {
  pregunta: Pregunta;
  valor: unknown;
  deshabilitado: boolean;
  onCambiar: (valor: unknown) => void;
}) {
  const id = useId();
  if (pregunta.tipo === 'rango_horas') {
    const rango = typeof valor === 'object' && valor !== null ? valor as Record<string, unknown> : {};
    return <fieldset disabled={deshabilitado} className="grid min-w-0 grid-cols-2 gap-3">
      <legend className="sr-only">{pregunta.texto}</legend>
      {(['desde', 'hasta'] as const).map((extremo) => <label key={extremo} className="min-w-0 space-y-2 text-sm font-medium">
        <span className="block">{extremo === 'desde' ? 'Desde' : 'Hasta'}</span>
        <input type="time" value={typeof rango[extremo] === 'string' ? rango[extremo] : ''}
          onChange={(e) => onCambiar({ ...rango, [extremo]: e.target.value })}
          className={'min-h-12 w-full min-w-0 rounded-xl border border-[#E3E8DE] bg-white px-2 text-base ' + foco} />
      </label>)}
    </fieldset>;
  }

  const varias = pregunta.tipo !== 'una';
  const seleccion = Array.isArray(valor) ? valor : [];
  return <fieldset disabled={deshabilitado} className={pregunta.tipo === 'dias' ? 'grid grid-cols-4 gap-2 sm:grid-cols-7' : 'space-y-3'}>
    <legend className="sr-only">{pregunta.texto}</legend>
    {pregunta.opciones.map((o) => {
      const marcado = varias ? seleccion.includes(o.valor) : valor === o.valor;
      return <label key={o.valor} className={opcion + (marcado ? 'border-[#35695D] bg-[#E7F0E7] text-[#263D34]' : 'border-[#E3E8DE] bg-white text-[#647168] hover:bg-[#F6F7F2]')
        + (pregunta.tipo === 'dias' ? ' flex-col justify-center gap-1 px-1 text-center' : '')}>
        <input type={varias ? 'checkbox' : 'radio'} name={id} value={o.valor} checked={marcado}
          aria-label={o.texto} className="h-4 w-4 shrink-0 accent-[#35695D]"
          onChange={() => onCambiar(varias ? marcado ? seleccion.filter((v) => v !== o.valor) : [...seleccion, o.valor] : o.valor)} />
        <span>{pregunta.tipo === 'dias' ? o.corto ?? o.texto : o.texto}</span>
      </label>;
    })}
  </fieldset>;
}
