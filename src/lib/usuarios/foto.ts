/**
 * Foto de perfil (D31): se guarda en Supabase Storage, bucket público "avatares", en la carpeta del usuario
 * (avatares/<id>/<fecha>.<ext>; las políticas solo dejan escribir en la propia). El tipo se decide por los primeros
 * bytes del archivo, no por lo que diga el navegador. Código puro: scripts/probar-inicio.ts.
 */
export const BUCKET_FOTOS = 'avatares';
export const MAX_FOTO_BYTES = 2 * 1024 * 1024;

export type TipoFoto = { mime: 'image/jpeg' | 'image/png' | 'image/webp'; ext: 'jpg' | 'png' | 'webp' };

const empieza = (b: Uint8Array, firma: number[], desde = 0) => firma.every((x, i) => b[desde + i] === x);

/** JPEG (FF D8 FF), PNG (89 50 4E 47 0D 0A 1A 0A) o WEBP ("RIFF" … "WEBP"). Otra cosa = null. */
export function tipoPorFirma(b: Uint8Array): TipoFoto | null {
  if (b.length >= 3 && empieza(b, [0xff, 0xd8, 0xff])) return { mime: 'image/jpeg', ext: 'jpg' };
  if (b.length >= 8 && empieza(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return { mime: 'image/png', ext: 'png' };
  if (b.length >= 12 && empieza(b, [0x52, 0x49, 0x46, 0x46]) && empieza(b, [0x57, 0x45, 0x42, 0x50], 8)) {
    return { mime: 'image/webp', ext: 'webp' };
  }
  return null;
}

export function validarFoto(b: Uint8Array): { ok: true; tipo: TipoFoto } | { ok: false; error: string } {
  if (!b.length) return { ok: false, error: 'La foto está vacía' };
  if (b.length > MAX_FOTO_BYTES) return { ok: false, error: 'La foto pesa más de 2 MB. Prueba con una más liviana.' };
  const tipo = tipoPorFirma(b);
  if (!tipo) return { ok: false, error: 'Usa una foto JPG, PNG o WEBP' };
  return { ok: true, tipo };
}

/** Ruta nueva en cada cambio: la URL cambia y ningún navegador muestra la foto vieja guardada en caché. */
export const rutaFoto = (usuarioId: string, tipo: TipoFoto, ahora: Date) => `${usuarioId}/${ahora.getTime()}.${tipo.ext}`;

/** De una URL pública guardada, la ruta dentro del bucket. Solo si es de la carpeta de ESE usuario (si no, null). */
export function rutaDeUrl(url: string | null, usuarioId: string): string | null {
  if (!url) return null;
  const marca = `/object/public/${BUCKET_FOTOS}/`;
  const i = url.indexOf(marca);
  if (i < 0) return null;
  const ruta = decodeURIComponent(url.slice(i + marca.length).split('?')[0]);
  return ruta.startsWith(`${usuarioId}/`) && !ruta.includes('..') ? ruta : null;
}

/** Mensaje claro cuando falta configurar Supabase (bucket o permisos). */
export function errorDeStorage(mensaje: string): string {
  if (/bucket not found/i.test(mensaje)) return 'Falta crear el espacio de fotos en Supabase (bucket "avatares")';
  if (/row-level security|unauthorized|not authorized/i.test(mensaje)) return 'Falta configurar los permisos de las fotos en Supabase';
  if (/exceeded the maximum allowed size|payload too large/i.test(mensaje)) return 'La foto pesa más de 2 MB. Prueba con una más liviana.';
  if (/mime type/i.test(mensaje)) return 'Usa una foto JPG, PNG o WEBP';
  return 'No se pudo guardar la foto. Intenta de nuevo.';
}
