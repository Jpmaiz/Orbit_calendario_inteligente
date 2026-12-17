'use client';

import { useVocabulario } from '@/components/vocabulario/ProveedorVocabulario';
import { useId, useRef, useState } from 'react';
import { usePeriodos } from './ProveedorPeriodos';
import { esPeriodoActual, type PeriodoAcademico } from './periodosFrontend';
import NecesitasInternet from '../pwa/NecesitasInternet';
import { useEnLinea } from '../pwa/useEnLinea';
import { mensajeError, SIN_RED } from '../pwa/errorRed';

const boton = 'min-h-11 rounded-xl border border-[#CEDFD5] bg-white px-3 py-2 text-xs font-semibold text-[#245B4C] hover:bg-[#E7F2E9] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B]';
const campo = 'mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-[#CEDFD5] bg-white px-3 py-2 text-base text-[#263D34] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B]';

export default function ConfiguracionPeriodo({ origen = 'dashboard', onCreado, onOcupadoChange }: {
  origen?: 'dashboard' | 'ia';
  onCreado?: (periodo: PeriodoAcademico) => void;
  onOcupadoChange?: (ocupado: boolean) => void;
}) {
  const { vocabulario: v, f } = useVocabulario();
  const id = useId();
  const estado = usePeriodos();
  const [nombre, establecerNombre] = useState('');
  const [inicio, establecerInicio] = useState('');
  const [fin, establecerFin] = useState('');
  const [error, establecerError] = useState<string | null>(null);
  const [guardado, establecerGuardado] = useState<PeriodoAcademico | null>(null);
  const [resumenCerrado, establecerResumenCerrado] = useState(false);
  const enviando = useRef(false);
  const abierto = estado.formulario === origen;
  const enLinea = useEnLinea();

  async function guardar() {
    if (enviando.current || estado.guardando || !enLinea) return;
    enviando.current = true;
    onOcupadoChange?.(true);
    establecerError(null);
    try {
      const periodo = await estado.guardar({ nombre, inicio, fin });
      establecerGuardado(periodo);
      establecerResumenCerrado(false);
      onCreado?.(periodo);
    } catch (error) {
      establecerError(mensajeError(error, 'No se pudo conectar con el servidor.'));
    } finally {
      enviando.current = false;
      onOcupadoChange?.(false);
    }
  }

  if (guardado && !resumenCerrado) return <aside className="mb-5 rounded-xl border border-[#C6E6D3] bg-[#E7F8EF] p-3 text-sm text-[#1F5D50]">
    <p role="status">{v.periodo} {guardado.nombre} guardado.{!esPeriodoActual(guardado) && ` Sus fechas no incluyen hoy; aún no hay un ${v.periodo.toLowerCase()} actual nuevo.`}</p>
    <button type="button" className={boton + ' mt-2'} onClick={() => establecerResumenCerrado(true)}>Cerrar</button>
  </aside>;

  if (estado.datos?.actual) return null;
  // Es opcional: sin conexión no se pide (salvo que ya esté llenando el formulario).
  if (!abierto && (!enLinea || estado.errorConsulta === SIN_RED)) return null;
  if (!abierto && estado.pospuesto) {
    return origen === 'ia' ? <button type="button" className={boton} disabled={estado.guardando}
      onClick={() => estado.abrir(origen)}>Configurar {v.periodo.toLowerCase()}</button> : null;
  }
  if (estado.cargando && !estado.datos) return null;
  if (!estado.datos) return estado.errorConsulta ? <aside className="mb-5 rounded-xl border border-[#E3E8DE] bg-[#FAFBF7] p-3 text-xs text-[#657360]">
    <p role="alert">{estado.errorConsulta}</p>
    <div className="mt-2 flex flex-wrap gap-2">
      <button type="button" className={boton} disabled={estado.cargando} onClick={() => void estado.recargar()}>Reintentar</button>
      <button type="button" className={boton} onClick={estado.posponer}>Ahora no</button>
    </div>
  </aside> : null;

  return <aside aria-labelledby={id + '-titulo'} className="mb-5 min-w-0 rounded-[20px] border border-[#DCE5D5] bg-[#EDF4E8] p-4 [overflow-wrap:anywhere]">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h2 id={id + '-titulo'} className="text-sm font-semibold text-[#2C4236]">¿Cuándo termina {f.tuSemestre}?</h2>
      <button type="button" className={boton} disabled={estado.guardando} onClick={estado.posponer}>Ahora no</button>
    </div>
    <p className="mt-2 text-xs leading-5 text-[#657360]">Estas fechas determinan la vigencia de tus {v.clases.toLowerCase()}.</p>
    {!abierto ? <button type="button" className={boton + ' mt-3'} disabled={estado.guardando} onClick={() => estado.abrir(origen)}>Configurar {v.periodo.toLowerCase()}</button> : (
      <form noValidate className="mt-4 space-y-3" aria-busy={estado.guardando} onSubmit={(e) => { e.preventDefault(); void guardar(); }}>
        <fieldset disabled={estado.guardando} className="min-w-0 space-y-3">
          <legend className="sr-only">Configurar {v.periodo.toLowerCase()}</legend>
          <div>
            <label htmlFor={id + '-nombre'} className="text-xs font-semibold">Nombre del {v.periodo.toLowerCase()}</label>
            <input id={id + '-nombre'} value={nombre} onChange={(e) => establecerNombre(e.target.value)} maxLength={50} placeholder="Ej. II/2026" required className={campo} />
          </div>
          <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor={id + '-inicio'} className="text-xs font-semibold">Fecha de inicio</label>
              <input id={id + '-inicio'} type="date" value={inicio} onChange={(e) => establecerInicio(e.target.value)} required className={campo} />
            </div>
            <div className="min-w-0">
              <label htmlFor={id + '-fin'} className="text-xs font-semibold">Fecha de fin</label>
              <input id={id + '-fin'} type="date" value={fin} onChange={(e) => establecerFin(e.target.value)} required className={campo} />
            </div>
          </div>
          <NecesitasInternet />
          <button type="submit" disabled={!enLinea} className="min-h-11 w-full rounded-xl bg-[#234F45] px-4 py-3 text-sm font-semibold text-white hover:bg-[#316457] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B]">
            {estado.guardando ? 'Guardando…' : `Guardar ${v.periodo.toLowerCase()}`}
          </button>
        </fieldset>
        {estado.guardando && <p role="status" className="text-xs text-[#35695D]">Guardando tu período…</p>}
        {error && error !== SIN_RED && <p role="alert" className="whitespace-pre-wrap rounded-xl border border-[#EED4D7] bg-[#FCF0F1] p-3 text-sm text-[#A34955]">{error}</p>}
      </form>
    )}
  </aside>;
}
