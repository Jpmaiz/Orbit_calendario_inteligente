import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/cliente';
import { crearClienteServidor, obtenerUsuario } from '@/lib/supabase/servidor';
import { BUCKET_FOTOS, MAX_FOTO_BYTES, errorDeStorage, rutaDeUrl, rutaFoto, validarFoto } from '@/lib/usuarios/foto';

/**
 * POST /api/perfil/foto   multipart/form-data con el campo "foto" (JPG, PNG o WEBP, máx. 2 MB)   (D31)
 * Sube la foto nueva a la carpeta del usuario, la deja como foto de perfil y borra la anterior.
 * Conviene recortarla cuadrada y reducirla (~512 px) en el navegador antes de subirla.
 * 200 { fotoUrl } · 400 { error } (ya redactado: tipo o tamaño) · 500 { error } (p. ej. falta el bucket en Supabase)
 */
export async function POST(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  let archivo: FormDataEntryValue | null;
  try {
    archivo = (await req.formData()).get('foto');
  } catch {
    return NextResponse.json({ error: 'Manda la foto como multipart/form-data en el campo "foto"' }, { status: 400 });
  }
  if (!archivo || typeof archivo === 'string') return NextResponse.json({ error: 'Falta la foto (campo "foto")' }, { status: 400 });
  if (archivo.size > MAX_FOTO_BYTES) {
    return NextResponse.json({ error: 'La foto pesa más de 2 MB. Prueba con una más liviana.' }, { status: 400 });
  }
  const bytes = new Uint8Array(await archivo.arrayBuffer());
  const v = validarFoto(bytes);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });

  try {
    // Con la sesión del usuario: las políticas del bucket solo le dejan escribir en su carpeta
    const supabase = await crearClienteServidor();
    const ruta = rutaFoto(user.id, v.tipo, new Date());
    const subida = await supabase.storage.from(BUCKET_FOTOS).upload(ruta, bytes, {
      contentType: v.tipo.mime, cacheControl: '31536000', upsert: false,
    });
    if (subida.error) {
      console.error('Error al subir la foto:', subida.error.message);
      return NextResponse.json({ error: errorDeStorage(subida.error.message) }, { status: 500 });
    }
    const fotoUrl = supabase.storage.from(BUCKET_FOTOS).getPublicUrl(ruta).data.publicUrl;

    const antes = await prisma.usuario.findUnique({ where: { id: user.id }, select: { fotoUrl: true } });
    await prisma.usuario.update({ where: { id: user.id }, data: { fotoUrl } });

    // La anterior se borra después de guardar la nueva; si falla, solo queda un archivo de más
    const vieja = rutaDeUrl(antes?.fotoUrl ?? null, user.id);
    if (vieja && vieja !== ruta) {
      const { error } = await supabase.storage.from(BUCKET_FOTOS).remove([vieja]);
      if (error) console.error('No se pudo borrar la foto anterior:', error.message);
    }
    return NextResponse.json({ fotoUrl });
  } catch (error) {
    console.error('Error POST /api/perfil/foto:', error);
    return NextResponse.json({ error: 'No se pudo guardar la foto. Intenta de nuevo.' }, { status: 500 });
  }
}

/** DELETE /api/perfil/foto → quita la foto (vuelven las iniciales). 200 { fotoUrl: null } */
export async function DELETE() {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const antes = await prisma.usuario.findUnique({ where: { id: user.id }, select: { fotoUrl: true } });
    await prisma.usuario.update({ where: { id: user.id }, data: { fotoUrl: null } });
    const vieja = rutaDeUrl(antes?.fotoUrl ?? null, user.id);
    if (vieja) {
      const supabase = await crearClienteServidor();
      const { error } = await supabase.storage.from(BUCKET_FOTOS).remove([vieja]);
      if (error) console.error('No se pudo borrar la foto:', error.message);
    }
    return NextResponse.json({ fotoUrl: null });
  } catch (error) {
    console.error('Error DELETE /api/perfil/foto:', error);
    return NextResponse.json({ error: 'No se pudo quitar la foto' }, { status: 500 });
  }
}
