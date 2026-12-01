import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma/cliente';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { resumenDe, TIPO_ENTRADA, type ResultadoImportacion } from '@/lib/importar/guardar';

/**
 * GET /api/importar → las últimas 5 importaciones guardadas (D27), para mostrar "Deshacer".
 * 200 { importaciones: [{ id, fecha, fuente, estado: 'aplicada' | 'deshecha', creados, actualizados, sePuedeDeshacer }] }
 */
export async function GET() {
  const user = await obtenerUsuario();
  if (!user) return NextResponse.json({ error: 'No autorizado' }, { status: 401 });
  try {
    const filas = await prisma.interpretacionIA.findMany({
      where: { usuarioId: user.id, tipoEntrada: TIPO_ENTRADA, estado: { in: ['aplicada', 'deshecha'] } },
      orderBy: { creadoEn: 'desc' },
      take: 5,
      select: { id: true, creadoEn: true, entradaOriginal: true, estado: true, resultado: true },
    });
    const limite = Date.now() - 7 * 86_400_000;
    return NextResponse.json({
      importaciones: filas.map((f) => {
        const { creados, actualizados } = resumenDe(f.resultado as ResultadoImportacion);
        return {
          id: f.id, fecha: f.creadoEn, fuente: f.entradaOriginal.replace(/^(archivo|enlace): /, ''), estado: f.estado,
          creados, actualizados, sePuedeDeshacer: f.estado === 'aplicada' && f.creadoEn.getTime() > limite,
        };
      }),
    });
  } catch (error) {
    console.error('Error GET /api/importar:', error);
    return NextResponse.json({ error: 'Error al leer las importaciones' }, { status: 500 });
  }
}
