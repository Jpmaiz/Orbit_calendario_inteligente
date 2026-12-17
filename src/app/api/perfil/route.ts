import { NextRequest, NextResponse } from 'next/server';
import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma/cliente';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { nombreVisible, normalizarApodo } from '@/lib/usuarios/perfil';
import { franjaCompatible, leerRitmo, normalizarRitmo, RITMO_POR_DEFECTO, type Ritmo } from '@/lib/usuarios/ritmo';
import { olvidarRitmo } from '@/lib/usuarios/zona';
import { olvidarDisponibilidad } from '@/lib/plan/disponibilidad';
import { esModo, funcionesDe, leerModo, VOCABULARIO } from '@/lib/usuarios/modo';

const seleccion = {
  nombre: true, apodo: true, email: true, ritmo: true, modo: true, inicioListo: true, fotoUrl: true,
} as const;
/** El ritmo con `franja` (v2.13: primer momento con energía alta) para que el front anterior siga funcionando. */
const conFranja = (r: Ritmo) => ({ ...r, franja: franjaCompatible(r.energia) });
type Fila = {
  nombre: string; apodo: string | null; email: string; ritmo: unknown; modo: string; inicioListo: boolean; fotoUrl: string | null;
};
const respuesta = (u: Fila) => {
  const modo = leerModo(u.modo);
  return {
    nombre: u.nombre, apodo: u.apodo, nombreVisible: nombreVisible(u), correo: u.email,
    ritmo: conFranja(leerRitmo(u.ritmo)), ritmoPorDefecto: conFranja(RITMO_POR_DEFECTO),
    modo, vocabulario: VOCABULARIO[modo], funciones: funcionesDe(modo), inicioListo: u.inicioListo, fotoUrl: u.fotoUrl,
  };
};

/**
 * GET /api/perfil → { nombre, apodo, nombreVisible, correo, ritmo, ritmoPorDefecto, modo, vocabulario, funciones, inicioListo, fotoUrl }
 * nombre = el de registro (no se edita aquí); apodo = cómo quiere que Orbit lo llame; nombreVisible = apodo || nombre.
 * ritmo = "Mi ritmo" { desde, hasta, maxHorasDia, diasLibres, energia: { manana, mediodia, tarde, noche: alta|normal|baja },
 *   energiaPreguntada, menosEstudio: [1–7], franja (solo compatibilidad v2.13) } (con los valores por defecto si no lo cambió).
 * modo = 'estudiante' | 'profesional' (D30); vocabulario = las palabras de la app en ese modo ({ materia: 'Proyecto', … });
 * funciones = qué se muestra ({ plazosHabiles, horasPorMateria, exportarHoras }).
 * inicioListo = ya vio las preguntas iniciales (D29); false → mostrarlas. fotoUrl = foto de perfil (D31) o null (iniciales).
 */
export async function GET() {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const u = await prisma.usuario.findUnique({ where: { id: user.id }, select: seleccion });
    if (!u) return NextResponse.json({ error: 'Perfil no encontrado' }, { status: 404 });
    return NextResponse.json(respuesta(u));
  } catch (error) {
    console.error('Error GET /api/perfil:', error);
    return NextResponse.json({ error: 'Error al obtener el perfil' }, { status: 500 });
  }
}

/**
 * PATCH /api/perfil  Body: { apodo?: string | null, ritmo?: { desde?, hasta?, maxHorasDia?, diasLibres?, energia?, energiaPreguntada?,
 *   menosEstudio?, franja? } | null, modo?: 'estudiante' | 'profesional' }
 * - apodo: máx. 40 caracteres; "" o null lo quita. El nombre de registro, el correo y Supabase Auth no se tocan.
 * - ritmo: cambio parcial (lo que no viene se conserva); null = volver a los valores por defecto. Todo con toques, sin texto:
 *   energia es parcial por momento ({ noche: "alta" }); las dos preguntas de la primera vez mandan
 *   { energia: { <mejor>: "alta", <cuesta>: "baja" }, energiaPreguntada: true } ("no sé" = no se manda ese momento).
 *   Desde el siguiente pedido, el plan, los huecos y "te faltarían" usan el ritmo nuevo.
 * - modo: cambia palabras y funciones visibles (D30). Los datos no se tocan: se puede volver atrás cuando quiera.
 * 200 = lo mismo que GET
 */
export async function PATCH(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  let body: { apodo?: unknown; ritmo?: unknown; modo?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: 'JSON inválido' }, { status: 400 });
  }
  const trae = (k: string) => typeof body === 'object' && body !== null && k in body;
  if (!trae('apodo') && !trae('ritmo') && !trae('modo')) {
    return NextResponse.json({ error: 'Usa { apodo }, { ritmo } y/o { modo }' }, { status: 400 });
  }

  try {
    const data: Prisma.UsuarioUpdateInput = {};
    if (trae('apodo')) {
      const v = normalizarApodo(body.apodo);
      if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
      data.apodo = v.apodo;
    }
    if (trae('modo')) {
      if (!esModo(body.modo)) return NextResponse.json({ error: 'modo: estudiante o profesional' }, { status: 400 });
      data.modo = body.modo;
    }
    if (trae('ritmo')) {
      if (body.ritmo === null) {
        data.ritmo = RITMO_POR_DEFECTO;
      } else {
        const actual = await prisma.usuario.findUnique({ where: { id: user.id }, select: { ritmo: true } });
        const v = normalizarRitmo(body.ritmo, leerRitmo(actual?.ritmo ?? null));
        if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400 });
        data.ritmo = v.ritmo;
      }
    }
    const u = await prisma.usuario.update({ where: { id: user.id }, data, select: seleccion });
    if (trae('ritmo')) {
      olvidarRitmo(user.id);
      olvidarDisponibilidad(user.id);
    }
    return NextResponse.json(respuesta(u));
  } catch (error) {
    console.error('Error PATCH /api/perfil:', error);
    return NextResponse.json({ error: 'Error al guardar el perfil' }, { status: 500 });
  }
}
