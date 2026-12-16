import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/cliente';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { modeloIA } from '@/lib/ia';
import { zonaDeUsuario } from '@/lib/usuarios/zona';
import { diaLocal } from '@/lib/plan/huecos';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';
import { ErrorLectura, LIMITES_LECTURA, leerTodo, textosDeArchivo } from '@/lib/importar/lector';
import { clasificar, CONFIG_IMPORTAR } from '@/lib/importar/clasificar';
import { cargarContextoImportacion } from '@/lib/importar/contexto';
import { clasificarConIA } from '@/lib/importar/ia';
import { armarVista, necesitanIA, paraElFront, resumir } from '@/lib/importar/vista';
import { descargarCalendario, ErrorEnlace } from '@/lib/importar/enlace';
import { TIPO_ENTRADA } from '@/lib/importar/guardar';

/**
 * POST /api/importar/leer — Importar un calendario (D27). NO guarda nada en el calendario del usuario.
 * Entrada: multipart con "archivo" (.ics o el .zip que exporta Google), o JSON { enlace } (Moodle, Google, webcal://).
 *
 * 200 {
 *   importacionId,                    ← se reenvía a /api/importar/confirmar
 *   fuente: { tipo: 'archivo' | 'enlace', nombre, calendarios: string[] },
 *   resumen: { horario, actividades, eventos, personales, yaEstan, cambios },
 *   ignorados: { pasados, lejanos, deOrbit, cancelados, diarios, aperturas, excepciones },
 *   ia: boolean,                      ← si se consultó a la IA
 *   items: [ItemImportado sin "interno"],
 *   advertencias: string[]
 * }
 * 400 { error } con un mensaje para mostrar (archivo dañado, enlace privado…).
 */
export const maxDuration = 60;

const DIA = 86_400_000;

export async function POST(req: NextRequest) {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });

  let textos: string[];
  let fuente: { tipo: 'archivo' | 'enlace'; nombre: string };
  try {
    const tipo = req.headers.get('content-type') ?? '';
    if (tipo.startsWith('multipart/form-data')) {
      const form = await req.formData();
      const archivo = form.get('archivo');
      if (!(archivo instanceof File)) return NextResponse.json({ error: 'Falta el archivo (.ics o .zip)' }, { status: 400 });
      if (archivo.size > LIMITES_LECTURA.bytesArchivo) return NextResponse.json({ error: 'El archivo pesa más de 4 MB.' }, { status: 413 });
      textos = textosDeArchivo(new Uint8Array(await archivo.arrayBuffer()));
      fuente = { tipo: 'archivo', nombre: (archivo.name || 'calendario.ics').slice(0, 100) };
    } else {
      const body = (await req.json().catch(() => null)) as { enlace?: unknown } | null;
      if (typeof body?.enlace !== 'string' || !body.enlace.trim() || body.enlace.length > 2000) {
        return NextResponse.json({ error: 'Manda un archivo (multipart "archivo") o { enlace }' }, { status: 400 });
      }
      const d = await descargarCalendario(body.enlace);
      textos = [d.texto];
      fuente = { tipo: 'enlace', nombre: d.host }; // el enlace completo NO se guarda: suele traer una llave privada
    }
  } catch (error) {
    const mensaje = error instanceof ErrorEnlace || error instanceof ErrorLectura ? error.message : 'No pude leer el archivo.';
    return NextResponse.json({ error: mensaje }, { status: 400 });
  }

  try {
    const ahora = new Date();
    const zona = await zonaDeUsuario(user.id);
    const hoy0 = instanteEnZona(diaLocal(ahora, zona), '00:00', zona);
    let leido;
    try {
      leido = leerTodo(textos, { zona, ventanaDesde: new Date(hoy0.getTime() - DIA), ventanaHasta: new Date(hoy0.getTime() + (CONFIG_IMPORTAR.diasAdelante + 1) * DIA) });
    } catch (error) {
      if (error instanceof ErrorLectura) return NextResponse.json({ error: error.message }, { status: 400 });
      throw error;
    }

    const { candidatos, ignorados } = clasificar(leido.eventos, { zona, ahora });
    const ctx = await cargarContextoImportacion(user.id, zona, candidatos, ahora);
    const pedir = necesitanIA(candidatos, ctx);
    const inicio = Date.now();
    const lecturas = pedir.length ? await clasificarConIA(pedir, ctx.materias) : new Map();
    const usoIA = pedir.length > 0 && lecturas !== null;
    const items = armarVista(candidatos, ctx, lecturas ?? new Map());

    const advertencias: string[] = [];
    if (leido.fallidos) advertencias.push(`${leido.fallidos} calendario(s) del .zip no se pudieron leer.`);
    if (pedir.length && !lecturas) advertencias.push('No pude consultar a la IA: revisa si cada evento es de la universidad o personal.');
    if (leido.eventos.length === 0) advertencias.push('El calendario está vacío.');
    else if (items.length === 0) advertencias.push('No encontré nada para importar: todo ya pasó, salió de Orbit o está a más de 4 meses.');

    const registro = await prisma.interpretacionIA.create({
      data: {
        usuarioId: user.id,
        tipoEntrada: TIPO_ENTRADA,
        entradaOriginal: `${fuente.tipo}: ${fuente.nombre}`,
        respuestaIa: { fuente: { ...fuente, calendarios: leido.calendarios }, items } as object,
        modeloUsado: usoIA ? modeloIA : 'reglas',
        tiempoRespuestaMs: pedir.length ? Date.now() - inicio : null,
        estado: 'pendiente',
      },
      select: { id: true },
    });

    return NextResponse.json({
      importacionId: registro.id,
      fuente: { ...fuente, calendarios: leido.calendarios },
      resumen: resumir(items),
      ignorados,
      ia: usoIA,
      items: items.map(paraElFront),
      advertencias,
    });
  } catch (error) {
    console.error('Error en /api/importar/leer:', error);
    return NextResponse.json({ error: 'Error al leer el calendario' }, { status: 500 });
  }
}
