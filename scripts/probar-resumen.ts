/**
 * Pruebas del resumen de la semana (D32), sin base de datos: qué vence, cuánto falta planificar, tiempo libre real
 * y sugerencias con su acción, en las palabras de cada modo.
 * Uso: npx tsx scripts/probar-resumen.ts
 */
import assert from 'node:assert/strict';
import { armarResumen, type DiaLibre, type EntradaResumen, type TareaSemana } from '@/lib/resumen/semana';
import { libresPorDia } from '@/lib/resumen/cargar';

const Z = 'America/La_Paz';
let fallas = 0, total = 0;
function prueba(nombre: string, fn: () => void) {
  total++;
  try { fn(); console.log(`✓ ${nombre}`); } catch (e) { fallas++; console.log(`✗ ${nombre}: ${(e as Error).message}`); }
}

const LUNES = new Date('2026-12-14T13:00:00Z');   // lunes 14 de diciembre, 09:00 en Bolivia
const FIN = new Date('2026-12-21T04:00:00Z');     // lunes 21, 00:00
const tarea = (id: string, titulo: string, vence: string, horas: number | null, planMin = 0, extra: Partial<TareaSemana> = {}): TareaSemana => ({
  id, titulo, tipo: 'tarea', estado: 'pendiente', fechaLimite: vence,
  estimado: horas === null ? null : { horas }, plan: planMin ? { minutos: planMin } : null,
  materia: { nombre: 'Redes II', color: '#2563eb' }, ...extra,
});
const INFORME = tarea('a', 'Informe de Redes', '2026-12-17T03:59:00Z', 4);                       // mié 16, 23:59
const EXAMEN = tarea('b', 'Examen Taller', '2026-12-18T12:00:00Z', 6, 120, { tipo: 'examen' });  // vie 18
const PROYECTO = tarea('c', 'Proyecto final', '2026-12-23T03:59:00Z', 10);                        // mar 22 (semana que viene)
const HECHA = tarea('d', 'Lectura', '2026-12-15T03:59:00Z', 2, 0, { estado: 'completada' });
const REUNION = tarea('e', 'Reunión de grupo', '2026-12-16T22:00:00Z', null, 0, { tipo: 'evento' });
const dias = (mins: number[]): DiaLibre[] => mins.map((m, i) => ({ dia: `2026-12-${14 + i}`, diaSemana: i + 1, libresMin: m }));
const base = (x: Partial<EntradaResumen> = {}): EntradaResumen => ({
  ahora: LUNES, zona: Z, modo: 'estudiante', inicio: LUNES, fin: FIN,
  tareas: [INFORME, EXAMEN, PROYECTO, HECHA, REUNION], dias: dias([60, 240, 120, 180, 60, 0, 0]),
  tieneHorario: true, semanaPasada: { horas: 5.5, top: 'Redes II' }, ...x,
});

prueba('Lunes: título, frase con cifras y lo que vence (sin lo cerrado)', () => {
  const r = armarResumen(base());
  assert.equal(r.titulo, 'Tu semana');
  assert.equal(r.destacar, true);
  assert.equal(r.frase, 'Esta semana vencen 3 tareas: ~8 h por planificar y ~11 h libres.');
  assert.equal(r.semanaPasada, 'La semana pasada le diste ~5,5 h a tus bloques de estudio, sobre todo a Redes II.');
  assert.deepEqual(r.cifras, { vencen: 3, porPlanificarHoras: 8, libresHoras: 11, semanaPasadaHoras: 5.5 });
  assert.deepEqual(r.vencen.map((v) => [v.titulo, v.dia, v.faltanHoras, v.conPlan]), [
    ['Reunión de grupo', 'mié 16', 0, false], ['Informe de Redes', 'mié 16', 4, false], ['Examen Taller', 'vie 18', 4, true],
  ]);
});

prueba('Sugerencias: planificar lo que vence sin plan, completar lo que falta y adelantar la semana pesada', () => {
  const r = armarResumen(base());
  assert.deepEqual(r.sugerencias.map((s) => s.texto), [
    '«Informe de Redes» vence el miércoles y todavía no tiene plan (~4 h).',
    'A «Examen Taller» le faltan ~4 h de plan y vence el viernes.',
    'La próxima semana viene pesada (~10 h en 1 tarea). Adelanta «Proyecto final» esta semana.',
  ]);
  assert.deepEqual(r.sugerencias.map((s) => s.accion), [
    { tipo: 'planificar', tareaId: 'a' }, { tipo: 'planificar', tareaId: 'b' }, { tipo: 'planificar', tareaId: 'c' },
  ]);
  assert.ok(r.sugerencias.every((s) => s.boton === 'Planificar'));
});

prueba('No alcanza el tiempo: lo dice con números y lleva a "Ver mi semana"', () => {
  const r = armarResumen(base({ dias: dias([60, 60, 60, 0, 0, 0, 0]) }));
  const s = r.sugerencias.find((x) => x.id === 'no_alcanza');
  assert.ok(s, 'debía avisar que no alcanza');
  assert.equal(s!.texto, 'Esta semana no alcanza: tienes ~3 h libres y ~8 h por planificar. Empieza por lo que vence primero y busca un rato extra.');
  assert.deepEqual(s!.accion, { tipo: 'ver_semana' });
  assert.ok(r.sugerencias.length <= 4);
});

prueba('Semana justa y día más libre (si es hoy, dice "Hoy")', () => {
  const justa = armarResumen(base({ tareas: [INFORME, EXAMEN], dias: dias([240, 60, 60, 60, 60, 0, 0]) }));
  assert.ok(justa.sugerencias.some((s) => s.id === 'justa'), '~8 h por planificar con ~8 h libres');
  // El proyecto de la semana que viene es chico (4 h): no hace falta "adelantar", pero hoy hay tiempo para avanzarlo
  const chico = tarea('c2', 'Proyecto final', '2026-12-23T03:59:00Z', 4);
  const libre = armarResumen(base({ tareas: [INFORME, chico], dias: dias([300, 60, 60, 60, 60, 0, 0]) }));
  const s = libre.sugerencias.find((x) => x.id.startsWith('dia_libre'));
  assert.equal(s?.texto, 'Hoy es tu día más libre (~5 h): buen momento para avanzar «Proyecto final».');
});

prueba('Sin nada ni horario, en modo profesional: sus palabras y sus acciones', () => {
  const r = armarResumen(base({ modo: 'profesional', tareas: [], tieneHorario: false, semanaPasada: { horas: 0, top: null } }));
  assert.equal(r.frase, 'Esta semana no vence nada. Tienes ~11 h libres.');
  assert.equal(r.semanaPasada, null);
  assert.deepEqual(r.sugerencias.map((s) => [s.id, s.accion.tipo]), [['sin_horario', 'agregar_compromiso'], ['vacio', 'agregar']]);
  assert.equal(r.sugerencias[1].texto, 'No tienes pendientes por delante. Cuéntale a Orbit lo que tienes esta semana.');
  const uno = armarResumen(base({ modo: 'profesional', tareas: [INFORME] }));
  assert.equal(uno.frase, 'Esta semana vence 1 pendiente: ~4 h por planificar y ~11 h libres.');
});

prueba('Domingo: mira la semana que viene; miércoles: "lo que queda"', () => {
  const domingo = new Date('2026-12-20T22:00:00Z');
  const r = armarResumen(base({ ahora: domingo, inicio: domingo, fin: new Date('2026-12-28T04:00:00Z'), tareas: [PROYECTO] }));
  assert.equal(r.titulo, 'Tu próxima semana');
  assert.equal(r.destacar, true);
  assert.ok(r.frase.startsWith('La semana que viene vence 1 tarea'));
  assert.equal(r.sugerencias[0].texto, '«Proyecto final» vence el martes y todavía no tiene plan (~10 h).');
  const miercoles = new Date('2026-12-16T14:00:00Z');
  const m = armarResumen(base({ ahora: miercoles, inicio: miercoles }));
  assert.equal(m.titulo, 'Lo que queda de tu semana');
  assert.equal(m.destacar, false);
  assert.equal(m.sugerencias[0].texto, '«Informe de Redes» vence hoy y todavía no tiene plan (~4 h).');
});

prueba('Tiempo libre real: huecos recortados al tope del ritmo menos lo ya planificado', () => {
  const huecos = [
    { dia: '2026-12-14', diaSemana: 1, huecos: [], libresMin: 300 },
    { dia: '2026-12-15', diaSemana: 2, huecos: [], libresMin: 300 },
    { dia: '2026-12-16', diaSemana: 3, huecos: [], libresMin: 300 },
    { dia: '2026-12-17', diaSemana: 4, huecos: [], libresMin: 90 },
  ];
  const r = libresPorDia(huecos, 240, [3], new Map([['2026-12-15', 180]]));
  assert.deepEqual(r.map((d) => d.libresMin), [240, 60, 120, 90]); // tope 4 h · ya tiene 3 h · día "menos estudio" (2 h) · pocos huecos
});

console.log(fallas ? `\n${fallas} de ${total} prueba(s) fallaron` : `\nTodas las pruebas pasaron (${total})`);
process.exit(fallas ? 1 : 0);
