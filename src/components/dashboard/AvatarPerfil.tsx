'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';
import IconoDashboard from './IconoDashboard';
import { FOTO_ACTUALIZADA } from '../perfil/CambiarFoto';

/** Consulta la foto persistida porque la página aún entrega el avatar de la sesión. */
export default function AvatarPerfil({ nombre, fotoUrl, pequeno = false, onFotoCargada }: {
  nombre: string | null; fotoUrl: string | null; pequeno?: boolean;
  onFotoCargada?: (fotoUrl: string | null) => void;
}) {
  const [fotoCargada, establecerFotoCargada] = useState<string | null | undefined>(undefined);
  const [fotoFallida, establecerFotoFallida] = useState<string | null>(null);
  const fotoActual = fotoCargada === undefined ? fotoUrl : fotoCargada;

  useEffect(() => {
    const controlador = new AbortController();
    function aplicar(foto: string | null) {
      establecerFotoCargada(foto);
      onFotoCargada?.(foto);
    }
    function actualizada(evento: Event) {
      const foto: unknown = (evento as CustomEvent<unknown>).detail;
      if (foto !== null && typeof foto !== 'string') return;
      controlador.abort(); // Una lectura anterior nunca debe pisar un cambio recién guardado.
      aplicar(foto);
    }
    window.addEventListener(FOTO_ACTUALIZADA, actualizada);
    void fetch('/api/perfil', { cache: 'no-store', signal: controlador.signal })
      .then(async (respuesta) => {
        if (!respuesta.ok) return;
        const datos: unknown = await respuesta.json();
        if (!controlador.signal.aborted && typeof datos === 'object' && datos !== null && 'fotoUrl' in datos
          && (datos.fotoUrl === null || typeof datos.fotoUrl === 'string')) aplicar(datos.fotoUrl);
      }).catch(() => { /* Se conserva el avatar disponible si no se puede consultar el perfil. */ });
    return () => {
      controlador.abort();
      window.removeEventListener(FOTO_ACTUALIZADA, actualizada);
    };
  }, [onFotoCargada]);

  const iniciales = nombre?.trim().split(/\s+/).slice(0, 2).map((parte) => Array.from(parte)[0]).join('').toLocaleUpperCase('es');
  const mostrarFoto = fotoActual && /^https?:\/\//i.test(fotoActual) && fotoFallida !== fotoActual;

  return (
    <div className={(pequeno ? 'h-[58px] w-[58px] text-[22px] ' : 'h-24 w-24 text-3xl ') + 'flex shrink-0 items-center justify-center overflow-hidden rounded-full border-[3px] border-white bg-linear-to-br from-[#E9F0E2] to-[#DCE9D5] font-semibold text-[#245B4C] shadow-[0_3px_12px_rgba(38,61,52,0.06)] ring-1 ring-[#DDE7D5]'}>
      {mostrarFoto ? <Image src={fotoActual} alt="Foto de perfil" width={96} height={96} unoptimized onError={() => establecerFotoFallida(fotoActual)} className="h-full w-full object-cover" /> : <span aria-hidden="true">{iniciales || <IconoDashboard nombre="perfil" className="h-9 w-9" />}</span>}
    </div>
  );
}
