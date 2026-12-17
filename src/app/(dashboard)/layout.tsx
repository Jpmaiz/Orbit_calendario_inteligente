import { redirect } from 'next/navigation';
import ProveedorPeriodos from '@/components/periodos/ProveedorPeriodos';
import ProveedorVocabulario from '@/components/vocabulario/ProveedorVocabulario';
import ConfiguracionPeriodo from '@/components/periodos/ConfiguracionPeriodo';
import ControlesDashboard from '@/components/dashboard/ControlesDashboard';
import BurbujaAvisos from '@/components/pwa/BurbujaAvisos';
import ImportarCalendario from '@/components/importar/ImportarCalendario';
import DetalleClase from '@/components/clases/DetalleClase';
import { obtenerUsuario } from '@/lib/supabase/servidor';
import { asegurarPerfil } from '@/lib/usuarios/perfil';
import { prisma } from '@/lib/prisma/cliente';
import { leerModo, type Modo } from '@/lib/usuarios/modo';

/** Modo (D30) y si ya vio las preguntas iniciales (D29). Si la base falla, no se bloquea la app con las preguntas. */
async function leerInicio(id: string): Promise<{ modo: Modo; inicioListo: boolean }> {
  try {
    const u = await prisma.usuario.findUnique({ where: { id }, select: { modo: true, inicioListo: true } });
    return { modo: leerModo(u?.modo), inicioListo: u?.inicioListo ?? true };
  } catch {
    return { modo: 'estudiante', inicioListo: true };
  }
}

export default async function LayoutDashboard({
  children,
}: {
  children: React.ReactNode;
}) {
  // Una sesión abierta cuya cuenta quedó sin perfil local se repara aquí (una vez por carga de página)
  const usuario = await obtenerUsuario();
  let modo: Modo = 'estudiante';
  if (usuario) {
    await asegurarPerfil(usuario);
    const inicio = await leerInicio(usuario.id);
    // D29: la primera vez van las preguntas iniciales (fuera del dashboard, sin barra). Al terminar u omitir, inicioListo = true.
    if (!inicio.inicioListo) redirect('/bienvenida');
    modo = inicio.modo;
  }

  return (
    <ProveedorVocabulario modo={modo}>
      <ProveedorPeriodos>
        <div className="min-h-dvh bg-[#F6F7F2] font-sans text-[#263D34] selection:bg-[#DCE8D5]">
          <main id="contenido-principal" className="mx-auto w-full min-w-0 max-w-none px-4 pb-[calc(7rem+env(safe-area-inset-bottom))] pt-6 md:max-w-3xl md:px-6 md:pt-10 lg:max-w-5xl lg:px-8 lg:pt-12">
            <div className="[body:has(dialog[open])_&]:hidden">
              <ConfiguracionPeriodo />
            </div>
            {children}
          </main>
          <ControlesDashboard ubicacion="navegacion" />
          {/* Solo con sesión: «¿Te avisamos antes de estudiar?» una vez, en la app instalada */}
          {usuario && <BurbujaAvisos />}
          {usuario && <ImportarCalendario />}
          {usuario && <DetalleClase />}
        </div>
      </ProveedorPeriodos>
    </ProveedorVocabulario>
  );
}
