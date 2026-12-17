'use client';

import { useVocabulario } from '@/components/vocabulario/ProveedorVocabulario';
import { useState } from 'react';
import type { ItemImportar, MateriaElegida, TipoActividad } from './contratoImportar';
import { TIPOS } from './contratoImportar';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const zona = 'America/La_Paz';
const DIAS = ['lun', 'mar', 'mié', 'jue', 'vie', 'sáb', 'dom'];
const formatoDia = new Intl.DateTimeFormat('es-BO', { timeZone: zona, weekday: 'short', day: 'numeric', month: 'short' });
const formatoHora = new Intl.DateTimeFormat('es-BO', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const diaEnZona = (d: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: zona }).format(d);

export type MateriaLista = { id: string; nombre: string; color: string };
/** Lo que el usuario tocó en una fila. `materia` definido = ya la confirmó o la cambió. */
export type Eleccion = { marcado: boolean; materia?: MateriaElegida; tipo?: TipoActividad; esOtra?: boolean };

function unir(partes: string[]) {
  return partes.length <= 1 ? partes.join('') : partes.slice(0, -1).join(', ') + ' y ' + partes[partes.length - 1];
}

/** «lun y mié · 09:00–10:30» o «mié 9 dic · 10:00» / «· todo el día». */
export function cuando(item: ItemImportar): string {
  if (item.clase === 'evento_fijo') {
    const dias = unir([...item.diasSemana].sort().map((d) => DIAS[d - 1]).filter(Boolean));
    return [dias, item.hora && (item.horaFin ? `${item.hora}–${item.horaFin}` : item.hora)].filter(Boolean).join(' · ');
  }
  if (!item.inicio) return '';
  const dia = formatoDia.format(item.inicio).replace(/[.,]/g, '');
  if (!item.horaDefinida) return `${dia} · todo el día`;
  const fin = item.fin && diaEnZona(item.fin) === diaEnZona(item.inicio) && +item.fin > +item.inicio ? '–' + formatoHora.format(item.fin) : '';
  return `${dia} · ${formatoHora.format(item.inicio)}${fin}`;
}

/** La materia que se ve: lo que eligió el usuario o, si no tocó nada, la propuesta del back. */
function materiaVisible(item: ItemImportar, eleccion: Eleccion, materias: MateriaLista[], palabras = { materia: 'Materia', sin: 'Sin materia' }) {
  const p = item.materiaPropuesta;
  const m = eleccion.materia;
  const nombreDe = (id: string) => materias.find((x) => x.id === id)?.nombre
    ?? (p.accion === 'vincular' ? (p.materiaId === id ? p.nombre : p.alternativas.find((a) => a.id === id)?.nombre) : undefined) ?? palabras.materia;
  const colorDe = (id: string) => materias.find((x) => x.id === id)?.color ?? '#9AA59D';
  if (m) {
    if (m.accion === 'vincular') return { texto: nombreDe(m.materiaId), color: colorDe(m.materiaId), duda: false, nueva: false, ninguna: false };
    if (m.accion === 'crear') return { texto: 'Nueva: ' + m.nombre, color: null, duda: false, nueva: true, ninguna: false };
    return { texto: palabras.sin, color: null, duda: false, nueva: false, ninguna: true };
  }
  if (p.accion === 'vincular') return { texto: p.nombre, color: colorDe(p.materiaId), duda: !p.seguro, nueva: false, ninguna: false };
  if (p.accion === 'crear') return { texto: 'Nueva: ' + p.nombre, color: null, duda: false, nueva: true, ninguna: false };
  if (p.accion === 'preguntar_nombre') return { texto: p.codigo || palabras.materia, color: null, duda: true, nueva: false, ninguna: false };
  return { texto: palabras.sin, color: null, duda: false, nueva: false, ninguna: true };
}

const chip = (sel: boolean) => 'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold transition-colors ' + foco + ' ' +
  (sel ? 'bg-[#35695D] text-white' : 'bg-[#F1F5EF] text-[#35695D] hover:bg-[#E3EEE6]');

function Segmento({ opciones, valor, alCambiar, etiqueta }: { opciones: { valor: boolean; texto: string }[]; valor: boolean; alCambiar: (v: boolean) => void; etiqueta: string }) {
  return <div role="radiogroup" aria-label={etiqueta} className="inline-flex rounded-full bg-[#F1F5EF] p-1">
    {opciones.map((o) => <button key={o.texto} type="button" role="radio" aria-checked={valor === o.valor} onClick={() => alCambiar(o.valor)}
      className={'min-h-9 rounded-full px-3.5 text-[13px] font-semibold transition-colors ' + foco + ' ' +
        (valor === o.valor ? 'bg-white text-[#1F5D50] shadow-[0_1px_3px_rgba(38,61,52,.15)]' : 'text-[#647168]')}>{o.texto}</button>)}
  </div>;
}

/** Una fila de «Revisa antes de traer»: casilla, qué y cuándo, materia, tipo, choques y la pregunta si la hay. */
export default function FilaImportar({ item, eleccion, materias, cambiar, deshabilitado }: {
  item: ItemImportar; eleccion: Eleccion; materias: MateriaLista[]; cambiar: (e: Partial<Eleccion>) => void; deshabilitado: boolean;
}) {
  const { vocabulario: v, f, tipo: nombreTipo } = useVocabulario();
  const [eligiendo, establecerEligiendo] = useState(false);
  const yaEsta = item.estado === 'ya_esta';
  const conCasilla = !yaEsta && item.estado !== 'horario_cambio';
  const apagada = !eleccion.marcado && !yaEsta;
  const materia = materiaVisible(item, eleccion, materias, { materia: v.materia, sin: f.sinMateria });
  const tipo = eleccion.tipo ?? item.tipo;
  const p = item.materiaPropuesta;

  // Opciones del selector (el mismo que el borrador, sin texto libre): tus materias, las nuevas propuestas y «Sin materia».
  const nuevas = [p.accion === 'crear' ? p.nombre : null, item.materiaSiEsClase].filter((n, i, a): n is string => !!n && a.indexOf(n) === i);
  const extra = p.accion === 'vincular' ? [p, ...p.alternativas.map((a) => ({ materiaId: a.id, nombre: a.nombre }))]
    .filter((a) => !materias.some((m) => m.id === a.materiaId)) : [];
  const elegido = (m: MateriaElegida) => {
    const actual: MateriaElegida = eleccion.materia ?? (p.accion === 'vincular' ? { accion: 'vincular', materiaId: p.materiaId } : p.accion === 'crear' ? { accion: 'crear', nombre: p.nombre } : { accion: 'ninguna' });
    return actual.accion === m.accion && (m.accion !== 'vincular' || (actual.accion === 'vincular' && actual.materiaId === m.materiaId))
      && (m.accion !== 'crear' || (actual.accion === 'crear' && actual.nombre === m.nombre));
  };
  const elegir = (m: MateriaElegida) => { cambiar({ materia: m }); establecerEligiendo(false); };

  return <li className={'rounded-2xl p-2 pr-3 transition-colors ' + (yaEsta ? 'bg-[#F6F7F3]' : 'bg-white shadow-[inset_0_0_0_1px_#E3E8DE]')}>
    <div className="flex items-start gap-1">
      {conCasilla
        ? <button type="button" role="checkbox" aria-checked={eleccion.marcado} aria-label={`Traer ${item.titulo}`} disabled={deshabilitado}
          onClick={() => cambiar({ marcado: !eleccion.marcado })}
          className={'grid h-11 w-11 shrink-0 place-items-center rounded-xl ' + foco}>
          <span aria-hidden="true" className={'grid h-[22px] w-[22px] place-items-center rounded-[7px] transition-colors ' +
            (eleccion.marcado ? 'bg-[#35695D]' : 'bg-white shadow-[inset_0_0_0_1.5px_#B9C4BC]')}>
            {eleccion.marcado && <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>}
          </span>
        </button>
        : <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center text-[#A3ACA5]">
          {yaEsta
            ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
            : <svg viewBox="0 0 24 24" fill="none" stroke="#916820" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-[18px] w-[18px]"><path d="M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4" /></svg>}
        </span>}

      <div className={'min-w-0 flex-1 py-2 transition-opacity ' + (apagada ? 'opacity-55' : '')}>
        <p className={'text-[15px] font-semibold leading-snug ' + (yaEsta ? 'text-[#647168]' : 'text-[#263D34]')}>{item.titulo}</p>
        <p className="mt-0.5 text-[13px] tabular-nums text-[#647168]">{cuando(item)}</p>

        {!yaEsta && <div className="mt-2 flex flex-wrap gap-1.5">
          <button type="button" aria-expanded={eligiendo} disabled={deshabilitado} onClick={() => establecerEligiendo((v) => !v)}
            aria-label={`${v.materia}: ${materia.texto}${materia.duda ? ', por confirmar' : ''}. Cambiar`}
            className={'inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold ' + foco + ' ' +
              (materia.duda ? 'bg-[#FCF2DE] text-[#7A5A1C]' : materia.ninguna ? 'bg-[#F3F5F0] text-[#647168]' : 'bg-[#EEF3EC] text-[#263D34]')}>
            {materia.color && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: materia.color }} />}
            {materia.nueva && <span aria-hidden="true" className="text-[#35695D]">+</span>}
            {materia.texto}{materia.duda && <span aria-hidden="true">¿?</span>}
          </button>
          {materia.ninguna && !eleccion.materia && item.materiaSiEsClase && <button type="button" disabled={deshabilitado}
            onClick={() => elegir({ accion: 'crear', nombre: item.materiaSiEsClase! })}
            className={'min-h-9 rounded-full px-3 text-[13px] font-semibold text-[#35695D] shadow-[inset_0_0_0_1.5px_#A9CDB9] hover:bg-[#EEF3EC] ' + foco}>Es {f.unaMateria}</button>}
          {item.clase === 'tarea' && tipo && item.tipoSeguro && <span className="inline-flex min-h-9 items-center rounded-full bg-[#F3F5F0] px-3 text-[13px] text-[#4C5A51]">{nombreTipo(tipo)}</span>}
          {item.choques.map((c) => <span key={c.titulo + c.cuando} className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-[#FCF2DE] px-3 text-[12.5px] font-medium text-[#7A5A1C]">
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5"><path d="M12 4 2.8 20h18.4ZM12 10v4.5M12 17.2h.01" /></svg>
            Se cruza con {c.titulo} · {c.cuando}
          </span>)}
        </div>}

        {eligiendo && <div role="group" aria-label={'Elegir ' + v.materia.toLowerCase()} className="orbit-aparece mt-2 flex flex-wrap gap-1.5 rounded-2xl bg-[#F6F8F3] p-2">
          {materias.map((m) => <button key={m.id} type="button" aria-pressed={elegido({ accion: 'vincular', materiaId: m.id })} className={chip(elegido({ accion: 'vincular', materiaId: m.id }))}
            onClick={() => elegir({ accion: 'vincular', materiaId: m.id })}>
            <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: m.color }} />{m.nombre}
          </button>)}
          {extra.map((a) => <button key={a.materiaId} type="button" aria-pressed={elegido({ accion: 'vincular', materiaId: a.materiaId })}
            className={chip(elegido({ accion: 'vincular', materiaId: a.materiaId }))} onClick={() => elegir({ accion: 'vincular', materiaId: a.materiaId })}>{a.nombre}</button>)}
          {nuevas.map((n) => <button key={n} type="button" aria-pressed={elegido({ accion: 'crear', nombre: n })} className={chip(elegido({ accion: 'crear', nombre: n }))}
            onClick={() => elegir({ accion: 'crear', nombre: n })}>+ Nueva: {n}</button>)}
          <button type="button" aria-pressed={elegido({ accion: 'ninguna' })} className={chip(elegido({ accion: 'ninguna' }))} onClick={() => elegir({ accion: 'ninguna' })}>{f.sinMateria}</button>
        </div>}

        {!yaEsta && item.clase === 'tarea' && !item.tipoSeguro && <div className="mt-2.5">
          <p className="mb-1.5 text-[12.5px] font-semibold text-[#916820]">¿Qué es?</p>
          <div role="radiogroup" aria-label={`Tipo de ${item.titulo}`} className="flex flex-wrap gap-1.5">
            {TIPOS.map((t) => <button key={t} type="button" role="radio" aria-checked={tipo === t} disabled={deshabilitado}
              onClick={() => cambiar({ tipo: t })} className={chip(tipo === t)}>{nombreTipo(t)}</button>)}
          </div>
        </div>}

        {item.detalle && <p className={'mt-2 text-[12.5px] leading-snug ' + (item.estado === 'actualiza' || item.estado === 'horario_cambio' ? 'text-[#916820]' : 'text-[#8A958D]')}>{item.detalle}</p>}

        {item.estado === 'parecido' && <div className="mt-2.5">
          <Segmento etiqueta="¿Es la misma?" valor={!eleccion.esOtra} alCambiar={(misma) => cambiar({ esOtra: !misma })}
            opciones={[{ valor: true, texto: 'Es la misma' }, { valor: false, texto: 'Es otra' }]} />
        </div>}
        {item.estado === 'horario_cambio' && <div className="mt-2.5">
          <Segmento etiqueta="¿Actualizar el horario?" valor={eleccion.marcado} alCambiar={(marcado) => cambiar({ marcado })}
            opciones={[{ valor: true, texto: 'Actualizar' }, { valor: false, texto: 'Dejar como está' }]} />
        </div>}
      </div>
    </div>
  </li>;
}
