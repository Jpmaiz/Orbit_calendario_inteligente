'use client';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';

/** Interruptor accesible (role="switch"): toda la fila es el área de toque. Lo usan Avisos y Tu calendario. */
export default function Interruptor({ titulo, detalle, activo, alCambiar, deshabilitado = false, principal = false }: {
  titulo: string; detalle?: string; activo: boolean; alCambiar: () => void; deshabilitado?: boolean; principal?: boolean;
}) {
  return <button type="button" role="switch" aria-checked={activo} disabled={deshabilitado} onClick={alCambiar}
    className={'flex min-h-14 w-full items-center gap-3 rounded-2xl px-3.5 py-2.5 text-left transition-colors disabled:opacity-55 ' + foco + ' ' +
      (principal ? (activo ? 'bg-[#E3EEE6]' : 'bg-[#F3F5F0]') : 'hover:bg-[#F6F8F3]')}>
    <span className="min-w-0 flex-1">
      <span className={'block leading-snug ' + (principal ? 'text-[15px] font-bold' : 'text-[14.5px] font-semibold')}>{titulo}</span>
      {detalle && <span className="mt-0.5 block text-[12.5px] leading-snug text-[#647168]">{detalle}</span>}
    </span>
    <span aria-hidden="true" className={'relative h-[26px] w-[44px] shrink-0 rounded-full transition-colors duration-200 ' + (activo ? 'bg-[#35695D]' : 'bg-[#CBD3CC]')}>
      <span className={'absolute top-[3px] h-5 w-5 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,.2)] transition-[left] duration-200 motion-reduce:transition-none ' + (activo ? 'left-[21px]' : 'left-[3px]')} />
    </span>
  </button>;
}
