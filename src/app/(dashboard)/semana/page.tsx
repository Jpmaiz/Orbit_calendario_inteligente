import { connection } from 'next/server';
import AgendaSemanaVista from '@/components/calendario/AgendaSemanaVista';
import TarjetaSemana from '@/components/resumen/TarjetaSemana';

export default async function PaginaSemana({ searchParams }: { searchParams: Promise<{ dia?: string | string[]; tarea?: string | string[] }> }) {
  await connection();
  // Desde Mes, «Ver el día en Semana» llega con ?dia=AAAA-MM-DD.
  // Desde los detalles de una clase («Lo que viene»), además ?tarea=<id> abre esa actividad.
  const { dia, tarea } = await searchParams;
  const diaInicial = typeof dia === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dia) && !Number.isNaN(Date.parse(dia)) ? dia : null;
  const tareaInicial = typeof tarea === 'string' && /^[\w-]{1,64}$/.test(tarea) ? tarea : null;
  return <div className="min-w-0 space-y-5">
    <TarjetaSemana />
    {/* key: si ya estás en Semana, cambiar ?dia o ?tarea vuelve a montar la vista con esos valores */}
    <AgendaSemanaVista key={(diaInicial ?? '') + (tareaInicial ?? '')} fechaActual={new Date().toISOString()} diaInicial={diaInicial} tareaInicial={tareaInicial} />
  </div>;
}
