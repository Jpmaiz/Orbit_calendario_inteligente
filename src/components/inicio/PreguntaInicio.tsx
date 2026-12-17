'use client';

import { useId, useState, type CSSProperties } from 'react';
import type { Pregunta } from '@/lib/usuarios/inicio';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#35695D] focus-visible:ring-offset-2';
const opcion = 'orbit-paso-item flex min-h-12 cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-left text-sm leading-6 motion-safe:transition-[background-color,border-color,color,transform] motion-safe:duration-200 active:scale-[.985] has-focus-visible:ring-2 has-focus-visible:ring-[#35695D] has-disabled:cursor-not-allowed has-disabled:opacity-50 ';
const colores = (marcado: boolean) => marcado ? 'border-[#35695D] bg-[#E3EEE6] font-semibold text-[#263D34] shadow-[0_6px_18px_-10px_rgba(35,79,69,.45)]' : 'border-[#E3E8DE] bg-white text-[#647168] hover:bg-[#F6F7F2]';

function Icono({ libro }: { libro: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6 shrink-0">
    {libro ? <path d="M12 5v15M3 4c3-1 6-1 9 1 3-2 6-2 9-1v15c-3-1-6-1-9 1-3-2-6-2-9-1Z" />
      : <><rect x="3" y="7" width="18" height="14" rx="3" /><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12c5 4 13 4 18 0M12 12v4" /></>}
  </svg>;
}

function ArcoDia({ pregunta, valor }: { pregunta: Pregunta; valor: unknown }) {
  const puntos = [
    { valor: 'manana', texto: 'Mañana', x: 32, y: 100 },
    { valor: 'mediodia', texto: 'Mediodía', x: 106, y: 38 },
    { valor: 'tarde', texto: 'Tarde', x: 214, y: 38 },
    { valor: 'noche', texto: 'Noche', x: 288, y: 100 },
  ].filter((p) => pregunta.opciones.some((o) => o.valor === p.valor));
  return <svg aria-hidden="true" viewBox="0 0 320 145" className="mx-auto w-full max-w-sm overflow-visible">
    <path d="M24 115C55-5 265-5 296 115" fill="none" stroke="#E3E8DE" strokeWidth="2" />
    <ellipse cx="160" cy="106" rx="38" ry="12" fill="none" stroke="#E3E8DE" />
    <circle cx="160" cy="106" r="6" fill="#35695D" />
    {puntos.map((p) => <g key={p.valor}>
      {valor === p.valor && <circle cx={p.x} cy={p.y} r="12" fill="#E3EEE6" />}
      <circle cx={p.x} cy={p.y} r={valor === p.valor ? 6 : 4} fill={valor === p.valor ? '#35695D' : '#E3E8DE'} />
      <text x={p.x} y={p.y + 25} textAnchor="middle" fontSize="11" fill={valor === p.valor ? '#35695D' : '#647168'}>{p.texto}</text>
    </g>)}
  </svg>;
}

export default function PreguntaInicio({ pregunta, valor, deshabilitado, onCambiar }: {
  pregunta: Pregunta;
  valor: unknown;
  deshabilitado: boolean;
  onCambiar: (valor: unknown) => void;
}) {
  const id = useId();
  const rango = typeof valor === 'object' && valor !== null ? valor as Record<string, unknown> : {};
  const horas = ['20:00', '22:30', '23:30'];
  const [personalizar, establecerPersonalizar] = useState(() => pregunta.tipo === 'rango_horas'
    && (rango.desde !== '07:00' || !horas.includes(String(rango.hasta))));
  if (pregunta.tipo === 'rango_horas') {
    return <fieldset disabled={deshabilitado} className="min-w-0 space-y-4">
      <legend className="sr-only">{pregunta.texto}</legend>
      <div className="flex flex-wrap gap-2">
        {horas.map((hora, i) => <button key={hora} type="button" style={{ '--i': i } as CSSProperties} aria-pressed={!personalizar && rango.desde === '07:00' && rango.hasta === hora}
          className={opcion + colores(!personalizar && rango.desde === '07:00' && rango.hasta === hora) + ' disabled:opacity-50 ' + foco}
          onClick={() => { establecerPersonalizar(false); onCambiar({ desde: '07:00', hasta: hora }); }}>Hasta las {hora}</button>)}
      </div>
      <button type="button" aria-expanded={personalizar} aria-controls={id} onClick={() => establecerPersonalizar((v) => !v)}
        className={'min-h-11 rounded-xl px-3 text-sm font-semibold text-[#35695D] hover:bg-[#F1F5F0] ' + foco}>{personalizar ? 'Usar una de estas' : 'Otra hora'}</button>
      {personalizar && <div id={id} className="grid min-w-0 grid-cols-2 gap-3">
        {(['desde', 'hasta'] as const).map((extremo) => <label key={extremo} className="min-w-0 space-y-2 text-sm font-medium">
          <span className="block">{extremo === 'desde' ? 'Desde' : 'Hasta'}</span>
          <input type="time" value={typeof rango[extremo] === 'string' ? rango[extremo] : ''}
            onChange={(e) => onCambiar({ ...rango, [extremo]: e.target.value })}
            className={'min-h-12 w-full min-w-0 rounded-xl border border-[#E3E8DE] bg-white px-2 text-base ' + foco} />
        </label>)}
      </div>}
    </fieldset>;
  }

  const varias = pregunta.tipo !== 'una';
  const seleccion = Array.isArray(valor) ? valor : [];
  const chips = pregunta.id === 'rindeMejor';
  return <fieldset disabled={deshabilitado} className="min-w-0 space-y-3">
    <legend className="sr-only">{pregunta.texto}</legend>
    {chips && <ArcoDia pregunta={pregunta} valor={valor} />}
    <div className={pregunta.tipo === 'dias' ? 'grid grid-cols-4 gap-2 sm:grid-cols-7' : chips ? 'flex flex-wrap gap-2' : 'space-y-3'}>
      {pregunta.opciones.map((o, i) => {
        const marcado = varias ? seleccion.includes(o.valor) : valor === o.valor;
        return <label key={o.valor} style={{ '--i': i } as CSSProperties} className={opcion + colores(marcado)
          + (pregunta.id === 'dedicacion' ? ' min-h-16 w-full rounded-[28px]' : chips ? '' : ' w-full')
          + (pregunta.tipo === 'dias' ? ' flex-col justify-center gap-1 px-1 text-center' : '')}>
          <input type={varias ? 'checkbox' : 'radio'} name={id} value={o.valor} checked={marcado}
            aria-label={o.texto} className="h-4 w-4 shrink-0 accent-[#35695D]"
            onClick={() => { if (!varias && marcado) onCambiar(o.valor); }}
            onChange={() => onCambiar(varias ? marcado ? seleccion.filter((v) => v !== o.valor) : [...seleccion, o.valor] : o.valor)} />
          {pregunta.id === 'dedicacion' && <span className="flex shrink-0 gap-1 text-[#35695D]">
            {(o.valor === 'estudio' || o.valor === 'ambos') && <Icono libro />}
            {(o.valor === 'trabajo' || o.valor === 'ambos') && <Icono libro={false} />}
          </span>}
          <span>{pregunta.tipo === 'dias' ? o.corto ?? o.texto : o.texto}</span>
        </label>;
      })}
    </div>
  </fieldset>;
}
