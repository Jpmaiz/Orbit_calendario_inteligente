import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/cliente';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { zonaDeUsuario } from '@/lib/usuarios/zona';
import { normalizarNotas } from '@/lib/borrador/notas';
import { olvidarDisponibilidad } from '@/lib/plan/disponibilidad';
import { aplicarCambio, enlaceMapa, hayClaseEse, leerFecha, sesionVacia, validarCambioSesion, type Sesion } from '@/lib/clases/sesion';

/**
 * Detalles de una clase en un día (D28). [id] = la clase fija (EventoFijo).
 *
 * GET /api/eventos/[id]/sesion?fecha=AAAA-MM-DD
 * 200 {
 *   clase: { id, titulo, diaSemana, horaInicio, horaFin, ubicacion, notas, materia: { id, nombre, color } | null, mapa },
 *   fecha,
 *   sesion: { notas, ubicacion, sinClase, mapa } | null,   ← lo propio de ESE día
 *   proximas: [{ id, titulo, tipo, fechaLimite, horaDefinida }]   ← lo que viene de esa materia (máx. 3)
 * }
 * "mapa": enlace de Google Maps si la ubicación es un lugar (no un código de aula).
 *
 * PUT /api/eventos/[id]/sesion  Body: { fecha, notas?, ubicacion?, sinClase? } (lo que no viene se conserva)
 * 200 { sesion: { notas, ubicacion, sinClase, mapa } | null }  (null = quedó vacía y se borró)
 * "sinClase: true" libera ese tiempo para estudiar y lo quita del calendario exportado.
 */
type Contexto = { params: Promise<{ id: string }> };

async function claseDe(id: string, usuarioId: string) {
  return prisma.eventoFijo.findFirst({
    where: { id, usuarioId, eliminadoEn: null },
    select: {
      id: true, titulo: true, diaSemana: true, horaInicio: true, horaFin: true, ubicacion: true, notas: true,
      vigenteDesde: true, vigenteHasta: true, materia: { select: { id: true, nombre: true, color: true } },
    },
  });
}

const publica = (s: Sesion | null) => (s ? { ...s, mapa: enlaceMapa(s.ubicacion) } : null);
const sesionDe = (f: { notas: unknown; ubicacion: string | null; sinClase: boolean } | null): Sesion | null =>
  f ? { notas: normalizarNotas(f.notas ?? []) ?? [], ubicacion: f.ubicacion, sinClase: f.sinClase } : null;

export async function GET(req: NextRequest, { params }: Contexto) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const { id } = await params;
  const fecha = new URL(req.url).searchParams.get('fecha');
  const dia = leerFecha(fecha);
  if (!dia) return NextResponse.json({ error: 'Usa ?fecha=AAAA-MM-DD' }, { status: 400 });
  try {
    const [clase, zona] = await Promise.all([claseDe(id, user.id), zonaDeUsuario(user.id)]);
    if (!clase) return NextResponse.json({ error: 'Clase no encontrada' }, { status: 404 });
    if (!hayClaseEse(clase, dia, zona)) return NextResponse.json({ error: 'Esa clase no hay ese día' }, { status: 400 });
    const [fila, proximas] = await Promise.all([
      prisma.sesionClase.findUnique({
        where: { eventoFijoId_fecha: { eventoFijoId: id, fecha: new Date(`${fecha}T00:00:00Z`) } },
        select: { notas: true, ubicacion: true, sinClase: true },
      }),
      clase.materia
        ? prisma.tarea.findMany({
          where: { usuarioId: user.id, materiaId: clase.materia.id, eliminadoEn: null, estado: 'pendiente', fechaLimite: { gte: new Date() } },
          orderBy: { fechaLimite: 'asc' }, take: 3,
          select: { id: true, titulo: true, tipo: true, fechaLimite: true, horaDefinida: true },
        })
        : [],
    ]);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { vigenteDesde, vigenteHasta, ...datos } = clase;
    return NextResponse.json({
      clase: { ...datos, notas: normalizarNotas(clase.notas ?? []) ?? [], mapa: enlaceMapa(clase.ubicacion) },
      fecha,
      sesion: publica(sesionDe(fila)),
      proximas,
    });
  } catch (error) {
    console.error('Error GET /api/eventos/[id]/sesion:', error);
    return NextResponse.json({ error: 'Error al leer la clase' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: Contexto) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  const { id } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }
  const v = validarCambioSesion(body);
  if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
  const dia = leerFecha(v.cambio.fecha)!;
  try {
    const [clase, zona] = await Promise.all([claseDe(id, user.id), zonaDeUsuario(user.id)]);
    if (!clase) return NextResponse.json({ error: 'Clase no encontrada' }, { status: 404 });
    if (!hayClaseEse(clase, dia, zona)) return NextResponse.json({ error: 'Esa clase no hay ese día' }, { status: 400 });
    const clave = { eventoFijoId: id, fecha: new Date(`${v.cambio.fecha}T00:00:00Z`) };
    const actual = await prisma.sesionClase.findUnique({ where: { eventoFijoId_fecha: clave }, select: { notas: true, ubicacion: true, sinClase: true } });
    const nueva = aplicarCambio(sesionDe(actual), v.cambio);

    if (sesionVacia(nueva)) {
      if (actual) await prisma.sesionClase.delete({ where: { eventoFijoId_fecha: clave } });
    } else {
      await prisma.sesionClase.upsert({
        where: { eventoFijoId_fecha: clave },
        update: { notas: nueva.notas, ubicacion: nueva.ubicacion, sinClase: nueva.sinClase },
        create: { ...clave, usuarioId: user.id, notas: nueva.notas, ubicacion: nueva.ubicacion, sinClase: nueva.sinClase },
      });
    }
    // "No hay clase" cambia las horas libres
    if ((actual?.sinClase ?? false) !== nueva.sinClase) olvidarDisponibilidad(user.id);
    return NextResponse.json({ sesion: sesionVacia(nueva) ? null : publica(nueva) });
  } catch (error) {
    console.error('Error PUT /api/eventos/[id]/sesion:', error);
    return NextResponse.json({ error: 'Error al guardar' }, { status: 500 });
  }
}
