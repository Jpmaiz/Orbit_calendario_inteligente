'use client';

import { useEffect, useId, useRef, useState, type ChangeEvent } from 'react';
import { useRouter } from 'next/navigation';
import NecesitasInternet from '../pwa/NecesitasInternet';
import { useEnLinea } from '../pwa/useEnLinea';
import { mensajeError } from '../pwa/errorRed';

export const FOTO_ACTUALIZADA = 'orbit:foto-actualizada';

const foco = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B] focus-visible:ring-offset-2';
const boton = 'min-h-11 rounded-xl px-3 py-2 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50 ' + foco;

/** El decodificador aplica EXIF antes de medir y recortar; nunca se sube el original. */
export async function prepararFoto(archivo: File): Promise<Blob> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(archivo.type)) {
    throw new Error('Elige una foto JPEG, PNG o WebP.');
  }
  if (!archivo.size) throw new Error('La foto está vacía.');

  let bitmap: ImageBitmap | null = null;
  let url: string | null = null;
  const canvas = document.createElement('canvas');
  try {
    let imagen: CanvasImageSource;
    let ancho: number;
    let alto: number;
    if (typeof createImageBitmap === 'function') {
      bitmap = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
      imagen = bitmap;
      ancho = bitmap.width;
      alto = bitmap.height;
    } else {
      // Los navegadores actuales aplican EXIF también al decodificar <img>.
      url = URL.createObjectURL(archivo);
      const elemento = new Image();
      elemento.src = url;
      await elemento.decode();
      imagen = elemento;
      ancho = elemento.naturalWidth;
      alto = elemento.naturalHeight;
    }
    if (!ancho || !alto) throw new Error('No se pudo leer la imagen. Elige otra foto.');
    canvas.width = 512;
    canvas.height = 512;
    const contexto = canvas.getContext('2d');
    if (!contexto) throw new Error('No se pudo preparar la foto en este navegador.');
    const lado = Math.min(ancho, alto);
    contexto.drawImage(imagen, (ancho - lado) / 2, (alto - lado) / 2, lado, lado, 0, 0, 512, 512);
    const foto = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (!blob || blob.type !== 'image/webp') reject(new Error('Este navegador no pudo convertir la foto a WebP.'));
        else resolve(blob);
      }, 'image/webp', 0.85);
    });
    if (foto.size > 2097152) throw new Error('La foto preparada pesa más de 2 MB. Elige otra imagen.');
    return foto;
  } finally {
    bitmap?.close();
    if (url) URL.revokeObjectURL(url);
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Controles de foto dentro de la hoja EditarPerfil, sin cambiar sus props públicas. */
export default function CambiarFoto({ fotoUrl, deshabilitado = false, onGuardado, onOcupadoChange }: {
  fotoUrl: string | null;
  deshabilitado?: boolean;
  onGuardado: (fotoUrl: string | null) => void;
  onOcupadoChange: (ocupado: boolean) => void;
}) {
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const enCurso = useRef(false);
  const solicitud = useRef<AbortController | null>(null);
  const montado = useRef(true);
  const [operacion, establecerOperacion] = useState<'subir' | 'quitar' | null>(null);
  const [error, establecerError] = useState<string | null>(null);
  const [mensaje, establecerMensaje] = useState<string | null>(null);
  const enLinea = useEnLinea();
  const router = useRouter();
  const ocupado = operacion !== null;
  const bloqueado = ocupado || deshabilitado || !enLinea;

  useEffect(() => {
    montado.current = true;
    return () => { montado.current = false; solicitud.current?.abort(); };
  }, []);

  async function guardar(archivo?: File) {
    if (enCurso.current || deshabilitado || !enLinea) return;
    enCurso.current = true;
    onOcupadoChange(true);
    establecerOperacion(archivo ? 'subir' : 'quitar');
    establecerError(null);
    establecerMensaje(null);
    const controlador = new AbortController();
    solicitud.current = controlador;
    try {
      let body: FormData | undefined;
      if (archivo) {
        const foto = await prepararFoto(archivo);
        if (!montado.current) return;
        body = new FormData();
        body.append('foto', foto, 'perfil.webp');
      }
      const respuesta = await fetch('/api/perfil/foto', {
        method: archivo ? 'POST' : 'DELETE', body, signal: controlador.signal,
      });
      const datos: unknown = await respuesta.json().catch(() => null);
      if (!montado.current) return;
      if (!respuesta.ok) {
        establecerError(typeof datos === 'object' && datos !== null && 'error' in datos && typeof datos.error === 'string'
          ? datos.error : 'No se pudo actualizar la foto. Intenta de nuevo.');
        return;
      }
      if (typeof datos !== 'object' || datos === null || !('fotoUrl' in datos)
        || (archivo ? typeof datos.fotoUrl !== 'string' || !datos.fotoUrl : datos.fotoUrl !== null)) {
        throw new Error('La respuesta de la foto no es válida. Vuelve a cargar tu perfil.');
      }
      onGuardado(datos.fotoUrl as string | null);
      window.dispatchEvent(new CustomEvent(FOTO_ACTUALIZADA, { detail: datos.fotoUrl }));
      establecerMensaje(archivo ? 'Foto actualizada.' : 'Foto quitada.');
      router.refresh();
    } catch (fallo) {
      if (montado.current && !controlador.signal.aborted) {
        establecerError(mensajeError(fallo, 'No se pudo actualizar la foto. Intenta de nuevo.'));
      }
    } finally {
      enCurso.current = false;
      if (montado.current) {
        establecerOperacion(null);
        onOcupadoChange(false);
      }
      solicitud.current = null;
    }
  }

  function elegir(evento: ChangeEvent<HTMLInputElement>) {
    const archivo = evento.target.files?.[0];
    evento.target.value = '';
    if (archivo) void guardar(archivo);
  }

  return <div className="mt-3 space-y-2" aria-busy={ocupado}>
    <input ref={entrada} id={id} type="file" accept="image/jpeg,image/png,image/webp" disabled={bloqueado}
      className="sr-only" tabIndex={-1} onChange={elegir} aria-label="Elegir foto de perfil" />
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={bloqueado} onClick={() => entrada.current?.click()} aria-describedby={id + '-ayuda'}
        className={boton + ' bg-[#35695D] text-white hover:bg-[#2D5C51]'}>{operacion === 'subir' ? 'Subiendo…' : 'Cambiar foto'}</button>
      {fotoUrl && <button type="button" disabled={bloqueado} onClick={() => void guardar()}
        className={boton + ' border border-[#E3E8DE] bg-white text-[#35695D] hover:bg-[#F6F7F2]'}>{operacion === 'quitar' ? 'Quitando…' : 'Quitar foto'}</button>}
    </div>
    <p id={id + '-ayuda'} className="text-xs leading-5 text-[#647168]">JPEG, PNG o WebP. Se recorta al centro antes de subirla.</p>
    <NecesitasInternet />
    <div aria-live="polite" aria-atomic="true" className="text-sm leading-6 text-[#35695D]">
      {ocupado ? <p>{operacion === 'subir' ? 'Subiendo tu foto…' : 'Quitando tu foto…'}</p> : mensaje ? <p>{mensaje}</p> : null}
    </div>
    {error && <p role="alert" className="rounded-xl border border-[#E3E8DE] bg-[#F6F7F2] p-3 text-sm leading-6 text-[#263D34]">{error}</p>}
  </div>;
}
