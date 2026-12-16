/**
 * Pruebas de los detalles de una clase (D28), sin base de datos: notas de la clase y de un día, "no hay clase",
 * ubicación con enlace al mapa, y que "no hay clase" libere el tiempo y salga del calendario exportado.
 * Uso: npx tsx scripts/probar-sesiones.ts
 */
import assert from 'node:assert/strict';
import { aplicarCambio, enlaceMapa, hayClaseEse, leerFecha, notasATexto, sesionVacia, validarCambioSesion } from '@/lib/clases/sesion';
import { ocupacionesDeClases } from '@/lib/plan/huecos';
import { claseAIcs } from '@/lib/calendario/exportar';
import { armarCalendario } from '@/lib/calendario/ics';
import { validarEvento } from '@/lib/validacion/evento';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';

const Z = 'America/La_Paz';
const en = (m: number, d: number, h: string) => instanteEnZona({ y: 2026, m, d }, h, Z);
const TALLER = {
  id: 'k-taller', titulo: 'Taller de Sistemas de Información', diaSemana: 2, horaInicio: '16:00', horaFin: '17:30',
  vigenteDesde: en(8, 3, '00:00'), vigenteHasta: en(12, 12, '23:59'),
};

let fallas = 0, total = 0;
function prueba(nombre: string, fn: () => void) {
  total++;
  try { fn(); console.log(`✓ ${nombre}`); } catch (e) { fallas++; console.log(`✗ ${nombre}: ${(e as Error).message}`); }
}

prueba('Fecha: AAAA-MM-DD real, con su día de la semana', () => {
  assert.deepEqual(leerFecha('2026-12-01'), { y: 2026, m: 12, d: 1, diaSemana: 2 });
  assert.equal(leerFecha('2026-02-30'), null);
  assert.equal(leerFecha('1/12/2026'), null);
});

prueba('¿Hay clase ese día? Mismo día de la semana y dentro del semestre', () => {
  assert.equal(hayClaseEse(TALLER, leerFecha('2026-12-01')!, Z), true);
  assert.equal(hayClaseEse(TALLER, leerFecha('2026-12-02')!, Z), false); // miércoles
  assert.equal(hayClaseEse(TALLER, leerFecha('2026-12-15')!, Z), false); // terminó el semestre
  assert.equal(hayClaseEse(TALLER, leerFecha('2026-07-28')!, Z), false); // todavía no empezaba
});

prueba('Cambio de un día: parcial, valida notas, ubicación y "no hay clase"; rechaza texto suelto', () => {
  const ok = validarCambioSesion({ fecha: '2026-12-01', notas: [{ categoria: 'llevar', texto: 'laptop' }], ubicacion: '  Auditorio  ' });
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual(ok.cambio, { fecha: '2026-12-01', notas: [{ categoria: 'llevar', texto: 'laptop' }], ubicacion: 'Auditorio' });
  assert.equal(validarCambioSesion({ fecha: '2026-12-01' }).ok, false);
  assert.equal(validarCambioSesion({ fecha: 'mañana', sinClase: true }).ok, false);
  assert.equal(validarCambioSesion({ fecha: '2026-12-01', notas: 'llevar laptop' }).ok, false);
  assert.equal(validarCambioSesion({ fecha: '2026-12-01', sinClase: 'si' }).ok, false);
  assert.equal(validarCambioSesion({ fecha: '2026-12-01', ubicacion: 'x'.repeat(201) }).ok, false);
});

prueba('Lo que no viene se conserva; una sesión vacía se borra', () => {
  const a = aplicarCambio(null, { fecha: '2026-12-01', sinClase: true });
  assert.deepEqual(a, { notas: [], ubicacion: null, sinClase: true });
  const b = aplicarCambio(a, { fecha: '2026-12-01', notas: [{ categoria: 'temas', texto: 'Normalización' }] });
  assert.equal(b.sinClase, true);
  assert.equal(sesionVacia(aplicarCambio(b, { fecha: '2026-12-01', notas: [], sinClase: false })), true);
});

prueba('Notas como texto para el calendario', () => {
  assert.equal(notasATexto([
    { categoria: 'llevar', texto: 'laptop' }, { categoria: 'llevar', texto: 'cargador' }, { categoria: 'otros', texto: 'Docente: Ing. Rojas' },
  ]), 'Llevar: laptop, cargador\nNotas: Docente: Ing. Rojas');
  assert.equal(notasATexto([]), null);
});

prueba('Ubicación: un lugar abre Google Maps; un código de aula no', () => {
  assert.equal(enlaceMapa('LSIS/A1-11'), null);
  assert.equal(enlaceMapa('A2-3'), null);
  assert.equal(enlaceMapa(''), null);
  assert.equal(enlaceMapa('Auditorio UCB Tupuraya'), 'https://www.google.com/maps/search/?api=1&query=Auditorio%20UCB%20Tupuraya');
  assert.ok(enlaceMapa('Biblioteca Central, Cochabamba')?.startsWith('https://www.google.com/maps/search/?api=1&query='));
});

prueba('"No hay clase" libera ese tiempo para estudiar (y solo ese día)', () => {
  const desde = en(11, 30, '00:00'), hasta = en(12, 9, '23:59');
  const todas = ocupacionesDeClases([TALLER], desde, hasta, Z);
  assert.equal(todas.length, 2); // martes 1 y martes 8
  const libres = ocupacionesDeClases([TALLER], desde, hasta, Z, new Set(['k-taller|2026-12-01']));
  assert.equal(libres.length, 1);
  assert.equal(libres[0].inicio.toISOString(), en(12, 8, '16:00').toISOString());
});

prueba('Calendario exportado: el día sin clase se quita (EXDATE) y las notas van a la descripción', () => {
  const e = claseAIcs({
    ...TALLER, ubicacion: 'LSIS/A1-11', materia: 'Taller de Sistemas de Información', modificadoEn: en(12, 1, '10:00'),
    notas: [{ categoria: 'llevar', texto: 'laptop' }], sinClase: ['2026-12-01', '2026-12-02'],
  }, Z, en(12, 1, '10:00'))!;
  const l = armarCalendario([e], { nombre: 'Orbit', zona: Z, ahora: en(12, 1, '10:00') }).replace(/\r\n /g, '').split('\r\n');
  assert.ok(l.includes('EXDATE;TZID=America/La_Paz:20261201T160000'), 'solo el martes; el miércoles no es día de clase');
  assert.ok(l.includes('DESCRIPTION:Llevar: laptop'));
});

prueba('Editar la clase: acepta notas para todas las semanas y rechaza las inválidas', () => {
  const ok = validarEvento({ notas: [{ categoria: 'otros', texto: 'Docente: Ing. Rojas' }] }, 'editar');
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual(ok.datos.notas, [{ categoria: 'otros', texto: 'Docente: Ing. Rojas' }]);
  assert.equal(validarEvento({ notas: [{ categoria: 'chisme', texto: 'x' }] }, 'editar').ok, false);
});

console.log(fallas ? `\n${fallas} de ${total} prueba(s) fallaron` : `\nTodas las pruebas pasaron (${total})`);
process.exit(fallas ? 1 : 0);
