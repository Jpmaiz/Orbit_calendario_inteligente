import { useVocabulario } from '@/components/vocabulario/ProveedorVocabulario';
import type { BloqueSemana } from './agendaSemana';
import { formatoHoraBolivia, inicioDiaBolivia, sumarDias } from './agendaSemana';
import type { BloqueEstudioAgenda, TareaAgenda } from './agendaDia';
import { diaEnBolivia, yaPaso } from './organizarTareasDia';
import CargaFallida from '../pwa/CargaFallida';
import { SIN_RED } from '../pwa/errorRed';

export const botonCalendario = 'min-h-11 rounded-xl border border-[#DEE8E1] bg-white px-4 text-sm font-medium text-[#35695D] transition-colors hover:bg-[#EDF3EE] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B]';
export const fechaCompleta = new Intl.DateTimeFormat('es-BO', {
  timeZone: 'America/La_Paz', weekday: 'long', day: 'numeric', month: 'short', year: 'numeric',
});
export const diasCortos = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
export const tiposActividad = [
  { tipo: 'clase', nombre: 'Clases', color: '#80ACC3', fondo: '#E5F0F7' },
  { tipo: 'evento', nombre: 'Eventos', color: '#C5A355', fondo: '#FBF0D9' },
  { tipo: 'tarea', nombre: 'Tareas', color: '#82AB95', fondo: '#E7F2E9' },
  { tipo: 'estudio', nombre: 'Estudio', color: '#A392C4', fondo: '#F2EDF8' },
] as const;

export function materiaAportaContexto(titulo: string, materia: string): boolean {
  const normalizar = (texto: string) => texto.trim().toLocaleLowerCase('es').replace(/\s+/g, ' ');
  return normalizar(titulo) !== normalizar(materia);
}

export function LeyendaCalendario() {
  const { vocabulario: v, f } = useVocabulario();
  const nombres: Record<string, string> = { clase: v.clases, tarea: v.tareas, estudio: f.Estudio };
  return <ul aria-label="Tipos de actividad" className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#697D72]">
    {tiposActividad.map(({ tipo, nombre, color }) => <li key={tipo} className="flex items-center gap-2">
      <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />{nombres[tipo] ?? nombre}
    </li>)}
  </ul>;
}

/** Toda la tarjeta se puede tocar para ver la tarea (sin anidar contenido dentro de un botón). */
function AbrirTarea({ tarea, alAbrir }: { tarea: TareaAgenda; alAbrir: (tarea: TareaAgenda) => void }) {
  const { vocabulario: v } = useVocabulario();
  return <button type="button" aria-label={'Ver ' + v.tarea.toLowerCase() + ': ' + tarea.titulo} onClick={() => alAbrir(tarea)}
    className="absolute inset-0 rounded-[20px] hover:bg-white/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#28746B]" />;
}

/** Cero mantenimiento: sin estados; lo pasado solo dice "Ya pasó". */
function MarcaPaso({ tarea }: { tarea: TareaAgenda }) {
  return yaPaso(tarea, new Date()) ? <p className="mt-2 text-xs text-[#657B70]">Ya pasó</p> : null;
}

export function TareaSinHora({ tarea, mostrarTipo = true, mostrarHora = true, alAbrir }: {
  tarea: TareaAgenda; mostrarTipo?: boolean; mostrarHora?: boolean; alAbrir?: (tarea: TareaAgenda) => void;
}) {
  const { vocabulario: v } = useVocabulario();
  return <article className="relative rounded-[20px] border border-[#DCE9DE] bg-[#F2F7F1] p-4 [overflow-wrap:anywhere]">
    <p className="text-xs font-semibold uppercase tracking-wider text-[#537663]">{mostrarTipo ? (mostrarHora ? v.tarea + ' · Hora por definir' : v.tarea) : (mostrarHora ? 'Hora por definir' : '')}</p>
    <h4 className="mt-1 text-sm font-semibold">{tarea.titulo}</h4>
    {tarea.materia && <p className="mt-1 text-xs text-[#5C7466]">{tarea.materia.nombre}</p>}
    <MarcaPaso tarea={tarea} />
    {alAbrir && <AbrirTarea tarea={tarea} alAbrir={alAbrir} />}
  </article>;
}

export function TarjetaEstudio({ bloque, fecha }: { bloque: BloqueEstudioAgenda; fecha?: string }) {
  const { f } = useVocabulario();
  // Recortar solo la presentación al día visible; conservar los instantes originales.
  const inicio = fecha ? new Date(Math.max(+bloque.inicio, +inicioDiaBolivia(fecha))) : bloque.inicio;
  const fin = fecha ? new Date(Math.min(+bloque.fin, +inicioDiaBolivia(sumarDias(fecha, 1)))) : bloque.fin;
  return <article className="h-full min-w-0 overflow-auto rounded-[20px] border border-[#E0D6EE] border-l-[3px] [border-left-style:dashed] border-l-[#A392C4] bg-[#F2EDF8] p-3 text-[#514369] [overflow-wrap:anywhere]">
    <p className="text-xs font-semibold uppercase tracking-wider">{bloque.tipo === 'repaso' ? f.Estudio + ' · Repaso' : f.Estudio}</p>
    <h4 className="mt-0.5 text-sm font-semibold leading-snug">{bloque.tarea.titulo}</h4>
    <p className="mt-1 text-xs leading-5">
      <time dateTime={inicio.toISOString()}>{formatoHoraBolivia.format(inicio)}</time>
      {' – '}<time dateTime={fin.toISOString()}>{formatoHoraBolivia.format(fin)}</time>
      {diaEnBolivia(fin) !== diaEnBolivia(inicio) && <span> (día siguiente)</span>}
    </p>
    {bloque.tarea.materia && <p className="mt-1 flex items-center gap-1.5 text-xs">
      <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: bloque.tarea.materia.color }} />
      {bloque.tarea.materia.nombre}
    </p>}
  </article>;
}

export function TarjetaActividad({ bloque, mostrarTipo = true, fecha, alAbrirTarea }: {
  bloque: BloqueSemana; mostrarTipo?: boolean; fecha?: string; alAbrirTarea?: (tarea: TareaAgenda) => void;
}) {
  const { vocabulario: v } = useVocabulario();
  if (bloque.tipo === 'estudio') return <TarjetaEstudio bloque={bloque.datos} fecha={fecha} />;
  const estilo = tiposActividad.find(({ tipo }) => tipo === bloque.tipo)!;
  const datos = bloque.datos;
  return <article className="relative h-full min-w-0 overflow-auto rounded-[20px] border border-white/80 border-l-[3px] p-3 text-[#294F44] [overflow-wrap:anywhere]"
    style={{ backgroundColor: estilo.fondo, borderLeftColor: datos.materia?.color ?? estilo.color }}>
    {mostrarTipo && <p className="text-xs font-semibold uppercase tracking-wider opacity-75">{bloque.tipo === 'clase' ? v.clase : bloque.tipo === 'evento' ? 'Evento' : v.tarea}</p>}
    <h4 className="mt-0.5 text-sm font-semibold leading-snug">{datos.titulo}</h4>
    <p className="mt-1 text-xs leading-5">
      {bloque.tipo === 'clase' && <>{bloque.datos.horaInicio} – {bloque.datos.horaFin}</>}
      {bloque.tipo === 'tarea' && <time dateTime={bloque.datos.fechaLimite.toISOString()}>{formatoHoraBolivia.format(bloque.datos.fechaLimite)}</time>}
      {bloque.tipo === 'evento' && <>
        <time dateTime={bloque.datos.inicio.toISOString()}>{formatoHoraBolivia.format(bloque.datos.inicio)}</time>
        {bloque.datos.fin && <> – <time dateTime={bloque.datos.fin.toISOString()}>{formatoHoraBolivia.format(bloque.datos.fin)}</time>
          {diaEnBolivia(bloque.datos.fin) !== diaEnBolivia(bloque.datos.inicio) && <span> (continúa varios días)</span>}</>}
      </>}
    </p>
    {datos.materia && (bloque.tipo === 'tarea' || materiaAportaContexto(datos.titulo, datos.materia.nombre)) && <p className="mt-1 text-xs opacity-80">{datos.materia.nombre}</p>}
    {'ubicacion' in datos && datos.ubicacion && <p className="mt-1 text-xs opacity-75">{datos.ubicacion}</p>}
    {bloque.tipo === 'tarea' && yaPaso(bloque.datos, new Date()) && <p className="mt-1 text-xs opacity-75">Ya pasó</p>}
    {bloque.tipo === 'tarea' && alAbrirTarea && <AbrirTarea tarea={bloque.datos} alAbrir={alAbrirTarea} />}
  </article>;
}

export function EstadoAgenda({ cargando, error, recargar }: { cargando: boolean; error: string | null; recargar: () => void }) {
  return <>
    {cargando && <p role="status" className="rounded-2xl bg-white p-6 text-sm text-[#35695D]">Cargando tu agenda…</p>}
    {error === SIN_RED && <CargaFallida texto="No se pudo cargar tu agenda." error={error} className="rounded-2xl bg-white px-5 py-4" />}
    {error && error !== SIN_RED && <div role="alert" className="rounded-2xl border border-[#EED4D7] bg-[#FCF0F1] p-4 text-sm text-[#A34955]">
      <p>{error.includes('America/La_Paz') ? 'Revisa la zona horaria de tu perfil para mostrar el calendario.' : error}</p>
      <button type="button" className={botonCalendario + ' mt-3'} onClick={recargar}>Volver a cargar</button>
    </div>}
  </>;
}

function minutos(hora: string) {
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

// Solo geometría visual: las tareas y eventos sin fin son hitos, sin duración asignada.
export function distribuirHorario(bloques: BloqueSemana[], fecha: string) {
  const inicio = inicioDiaBolivia(fecha).getTime();
  const finDia = inicioDiaBolivia(sumarDias(fecha, 1)).getTime();
  const posiciones = bloques.map((bloque) => {
    const desde = minutos(bloque.hora);
    const fin = bloque.tipo === 'clase' ? minutos(bloque.datos.horaFin)
      : (bloque.tipo === 'evento' || bloque.tipo === 'estudio') && bloque.datos.fin
        ? (Math.min(finDia, bloque.datos.fin.getTime()) - inicio) / 60000 : null;
    return { bloque, desde, hasta: fin === null ? null : Math.max(desde, fin) };
  });
  const inicioMasTemprano = posiciones.length
    ? Math.floor(Math.min(...posiciones.map(({ desde }) => desde)) / 60) : null;
  // Mantener el contexto del día completo; ampliar solo si empieza antes de las 07:00.
  const primeraHora = inicioMasTemprano !== null && inicioMasTemprano < 7
    ? Math.max(0, inicioMasTemprano - 1) : 7;
  // Borde de cálculo del día: la vista lo etiqueta y posiciona como 23:59.
  const ultimaHora = 24;
  const escala = 1.6;
  const carriles: number[] = [];
  const distribuidos = posiciones.map((posicion) => {
    const top = (posicion.desde - primeraHora * 60) * escala;
    const height = Math.max(88, ((posicion.hasta ?? posicion.desde) - posicion.desde) * escala);
    let carril = carriles.findIndex((final) => final <= top);
    if (carril === -1) carril = carriles.length;
    carriles[carril] = top + height + 6;
    return { ...posicion, top, height, carril };
  });
  return {
    bloques: distribuidos, carriles: Math.max(1, carriles.length), primeraHora, ultimaHora,
    altura: Math.max((ultimaHora - primeraHora) * 60 * escala, ...distribuidos.map(({ top, height }) => top + height + 12)),
    escala,
  };
}
