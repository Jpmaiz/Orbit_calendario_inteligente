/**
 * Plazos en días hábiles (D30, Orbit para profesionales): "vence en 10 días hábiles" → la fecha exacta,
 * sin sábados, domingos ni feriados. Se cuenta desde el día SIGUIENTE al de inicio (como un plazo desde la
 * notificación). Fechas de calendario "YYYY-MM-DD", sin horas ni zona. Código puro: scripts/probar-inicio.ts.
 */
import { FERIADOS, FERIADOS_HASTA, type Feriado } from './feriados';

export const MAX_DIAS_HABILES = 365;
export type Departamento = 'cochabamba';

const RE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

const aUTC = (f: string) => {
  const [, y, m, d] = RE_FECHA.exec(f)!;
  return Date.UTC(+y, +m - 1, +d);
};
const deUTC = (t: number) => new Date(t).toISOString().slice(0, 10);

/** true si es una fecha real ("2027-02-30" no lo es). */
export function esFecha(v: unknown): v is string {
  if (typeof v !== 'string' || !RE_FECHA.test(v)) return false;
  return deUTC(aUTC(v)) === v;
}

export const sumarDias = (f: string, n: number) => deUTC(aUTC(f) + n * 864e5);
/** 1 = lunes … 7 = domingo */
export const diaSemana = (f: string) => ((new Date(aUTC(f)).getUTCDay() + 6) % 7) + 1;

/** "viernes 8 de enero de 2027" */
export function fechaLarga(f: string): string {
  const [, y, m, d] = RE_FECHA.exec(f)!;
  return `${DIAS[diaSemana(f) - 1]} ${+d} de ${MESES[+m - 1]} de ${y}`;
}

/** Hoy, como fecha de calendario en la zona del usuario. */
export function hoyEn(zona: string, ahora = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: zona, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ahora);
}

export type ResultadoHabiles = {
  desde: string;
  dias: number;
  fecha: string;               // el día en que vence
  fechaTexto: string;          // "viernes 8 de enero de 2027"
  diasCorridos: number;        // días de calendario desde `desde`
  finesDeSemana: number;       // sábados y domingos saltados
  feriados: { fecha: string; nombre: string }[]; // feriados saltados (solo los que caían entre semana)
  explicacion: string;         // ya redactada: "Se saltaron 4 días de fin de semana y 2 feriados (Navidad y Año Nuevo)."
  fueraDeCobertura: boolean;   // pasó la última fecha con feriados cargados: después solo se saltan fines de semana
};

const unir = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`);

export function sumarDiasHabiles(
  desde: string,
  dias: number,
  opciones: { departamento?: Departamento | null; feriados?: Feriado[] } = {},
): ResultadoHabiles {
  if (!esFecha(desde)) throw new Error('desde: usa YYYY-MM-DD');
  if (!Number.isInteger(dias) || dias < 1 || dias > MAX_DIAS_HABILES) throw new Error(`dias: de 1 a ${MAX_DIAS_HABILES}`);
  const lista = opciones.feriados ?? FERIADOS;
  const feriadosDe = new Map<string, string>();
  for (const f of lista) {
    if (f.alcance === 'nacional' || f.alcance === opciones.departamento) feriadosDe.set(f.fecha, f.nombre);
  }

  let fecha = desde;
  let contados = 0;
  let finesDeSemana = 0;
  const saltados: { fecha: string; nombre: string }[] = [];
  while (contados < dias) {
    fecha = sumarDias(fecha, 1);
    if (diaSemana(fecha) >= 6) {
      finesDeSemana++;
      continue;
    }
    const feriado = feriadosDe.get(fecha);
    if (feriado) {
      saltados.push({ fecha, nombre: feriado });
      continue;
    }
    contados++;
  }

  const partes: string[] = [];
  if (finesDeSemana) partes.push(`${finesDeSemana} ${finesDeSemana === 1 ? 'día' : 'días'} de fin de semana`);
  if (saltados.length) {
    const nombres = [...new Set(saltados.map((s) => s.nombre))];
    partes.push(`${saltados.length} ${saltados.length === 1 ? 'feriado' : 'feriados'} (${unir(nombres)})`);
  }
  const fueraDeCobertura = fecha > FERIADOS_HASTA;
  let explicacion = partes.length ? `Se saltaron ${unir(partes)}.` : 'No hubo días que saltar.';
  if (fueraDeCobertura) explicacion += ` Después del ${fechaLarga(FERIADOS_HASTA)} solo se saltan los fines de semana.`;

  return {
    desde, dias, fecha, fechaTexto: fechaLarga(fecha),
    diasCorridos: Math.round((aUTC(fecha) - aUTC(desde)) / 864e5),
    finesDeSemana, feriados: saltados, explicacion, fueraDeCobertura,
  };
}
