import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/cliente';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { aplicarRespuestas, paraGuardar, PREGUNTAS, validarRespuestas } from '@/lib/usuarios/inicio';
import { leerRitmo } from '@/lib/usuarios/ritmo';
import { leerPreferencias } from '@/lib/avisos/preferencias';
import { VOCABULARIO, funcionesDe } from '@/lib/usuarios/modo';
import { olvidarRitmo } from '@/lib/usuarios/zona';
import { olvidarDisponibilidad } from '@/lib/plan/disponibilidad';

/**
 * GET /api/perfil/inicio → { inicioListo, preguntas: [...], respuestas }
 * preguntas = las preguntas iniciales en orden (D29), listas para dibujar: { id, texto, ayuda, tipo, opciones, obligatoria,
 *   soloSi, porDefecto }. respuestas = lo que respondió antes (o null).
 */
export async function GET() {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const u = await prisma.usuario.findUnique({ where: { id: user.id }, select: { inicioListo: true, respuestasInicio: true } });
    if (!u) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 });
    return NextResponse.json({ inicioListo: u.inicioListo, preguntas: PREGUNTAS, respuestas: u.respuestasInicio ?? null });
  } catch (error) {
    console.error('Error GET /api/perfil/inicio:', error);
    return NextResponse.json({ error: 'Error al leer las preguntas' }, { status: 500 });
  }
}

/**
 * PUT /api/perfil/inicio
 *   Body: { respuestas: { dedicacion, area?, rindeMejor?, cuestaMas?, desde?, hasta?, horasDia?, diasLibres?, dificultades? } }
 *     → aplica las respuestas (ritmo, avisos y modo recomendado) y marca inicioListo.
 *     200 { recomendacion: { modo, titulo, motivo, incluye[] }, resumen[], sugerirAvisos, primerPaso, otrosPasos[], pasos: { estudiante, profesional } (cada uno { primerPaso, otrosPasos[] }),
 *           modo, vocabulario, funciones }
 *     El modo queda en el recomendado; si elige el otro: PATCH /api/perfil { modo }.
 *   Body: { omitir: true } → solo marca inicioListo (no cambia nada más). 200 { inicioListo: true }
 * 400 = respuesta inválida ({ error } ya redactado). Se puede volver a responder: pisa el ritmo con lo nuevo.
 */
export async function PUT(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  let body: { respuestas?: unknown; omitir?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }
  if (typeof body !== 'object' || body === null) return NextResponse.json({ error: 'Usa { respuestas } u { omitir: true }' }, { status: 400 });

  try {
    if (body.omitir === true) {
      await prisma.usuario.update({ where: { id: user.id }, data: { inicioListo: true } });
      return NextResponse.json({ inicioListo: true });
    }
    const v = validarRespuestas(body.respuestas);
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });

    const actual = await prisma.usuario.findUnique({ where: { id: user.id }, select: { ritmo: true, avisos: true } });
    if (!actual) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 });
    const a = aplicarRespuestas(v.valor, leerRitmo(actual.ritmo), leerPreferencias(actual.avisos));
    if (!a.ok) return NextResponse.json({ error: a.error }, { status: 400 });

    const { ritmo, avisos, recomendacion, resumen, sugerirAvisos, primerPaso, otrosPasos, pasos } = a.valor;
    await prisma.usuario.update({
      where: { id: user.id },
      data: {
        ritmo, avisos, modo: recomendacion.modo, inicioListo: true,
        respuestasInicio: paraGuardar(v.valor, new Date()),
      },
    });
    olvidarRitmo(user.id);
    olvidarDisponibilidad(user.id);

    const modo = recomendacion.modo;
    return NextResponse.json({
      recomendacion, resumen, sugerirAvisos, primerPaso, otrosPasos, pasos,
      modo, vocabulario: VOCABULARIO[modo], funciones: funcionesDe(modo),
    });
  } catch (error) {
    console.error('Error PUT /api/perfil/inicio:', error);
    return NextResponse.json({ error: 'Error al guardar tus respuestas' }, { status: 500 });
  }
}
