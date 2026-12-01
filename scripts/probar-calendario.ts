/**
 * Pruebas del calendario exportado (D26), sin base de datos: formato .ics y cómo se ve cada cosa de Orbit.
 * Uso: npx tsx scripts/probar-calendario.ts
 */
import assert from 'node:assert/strict';
import { armarCalendario, desfase, escapar, plegar, SUFIJO_UID } from '@/lib/calendario/ics';
import { bloqueAIcs, claseAIcs, conMateria, eventoAIcs, tareaAIcs } from '@/lib/calendario/exportar';
import { CALENDARIO_POR_DEFECTO, leerPreferenciasCalendario, normalizarPreferenciasCalendario } from '@/lib/calendario/preferencias';
import { enlacesDe, nuevoToken, tokenValido } from '@/lib/calendario/enlace';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';

const ZONA = 'America/La_Paz';
const en = (m: number, d: number, h: string) => instanteEnZona({ y: 2026, m, d }, h, ZONA);
const AHORA = en(12, 1, '10:00');
const cal = (eventos: Parameters<typeof armarCalendario>[0]) => armarCalendario(eventos, { nombre: 'Orbit', zona: ZONA, ahora: AHORA });
/** Desplegado: las líneas como las lee un calendario. */
const lineas = (texto: string) => texto.replace(/\r\n /g, '').split('\r\n');

let fallas = 0, total = 0;
function prueba(nombre: string, fn: () => void) {
  total++;
  try { fn(); console.log(`✓ ${nombre}`); } catch (e) { fallas++; console.log(`✗ ${nombre}: ${(e as Error).message}`); }
}

prueba('Texto: escapa \\ ; , y saltos de línea', () => {
  assert.equal(escapar('Llevar: bata, guantes; lápiz\\goma\nY regla'), 'Llevar: bata\\, guantes\\; lápiz\\\\goma\\nY regla');
});

prueba('Líneas largas: se pliegan a 75 bytes sin cortar letras con tilde', () => {
  const larga = 'DESCRIPTION:' + 'Señalización y conmutación '.repeat(12);
  const plegada = plegar(larga);
  for (const l of plegada.split('\r\n')) assert.ok(Buffer.byteLength(l, 'utf8') <= 75, `línea de ${Buffer.byteLength(l)} bytes`);
  assert.equal(plegada.replace(/\r\n /g, ''), larga);
});

prueba('Zona: Bolivia es -0400', () => {
  assert.equal(desfase(ZONA, AHORA), '-0400');
});

prueba('Clase: semanal en hora local, desde el semestre hasta su último día', () => {
  const e = claseAIcs({
    id: 'c1', titulo: 'Redes II', diaSemana: 3, horaInicio: '08:00', horaFin: '09:30', ubicacion: 'Aula 204',
    vigenteDesde: en(8, 3, '00:00'), vigenteHasta: en(12, 12, '00:00'), materia: 'Redes II', modificadoEn: AHORA,
  }, ZONA, AHORA);
  assert.ok(e);
  const l = lineas(cal([e!]));
  assert.ok(l.includes('DTSTART;TZID=America/La_Paz:20260805T080000'), 'primer miércoles: 5 de agosto');
  assert.ok(l.includes('DTEND;TZID=America/La_Paz:20260805T093000'));
  assert.ok(l.includes('RRULE:FREQ=WEEKLY;UNTIL=20261213T035900Z'), 'hasta el 12/12 a las 23:59 de Bolivia');
  assert.ok(l.includes('BEGIN:VTIMEZONE') && l.includes('TZOFFSETTO:-0400'));
  assert.ok(l.includes('LOCATION:Aula 204'));
});

prueba('Clase con horario roto o sin ningún día dentro del semestre: no se exporta', () => {
  const base = { id: 'c2', titulo: 'X', diaSemana: 1, ubicacion: null, vigenteDesde: null, vigenteHasta: null, materia: null, modificadoEn: AHORA };
  assert.equal(claseAIcs({ ...base, horaInicio: '10:00', horaFin: '09:00' }, ZONA, AHORA), null);
  // Semestre de un solo lunes y la clase es los miércoles
  assert.equal(claseAIcs({ ...base, diaSemana: 3, horaInicio: '10:00', horaFin: '11:00', vigenteDesde: en(8, 3, '00:00'), vigenteHasta: en(8, 3, '00:00') }, ZONA, AHORA), null);
});

prueba('Examen: a su hora, con su duración y la materia en el título', () => {
  const e = tareaAIcs({
    id: 't1', titulo: 'Parcial 2', tipo: 'examen', fechaLimite: en(12, 9, '10:00'), horaDefinida: true, duracionMin: 120,
    descripcion: 'Temas: OSPF, EIGRP', materia: 'Redes II', modificadoEn: AHORA,
  }, ZONA, 'https://orbit.test/dia');
  const l = lineas(cal([e]));
  assert.ok(l.includes('SUMMARY:Parcial 2 · Redes II'));
  assert.ok(l.includes('DTSTART:20261209T140000Z') && l.includes('DTEND:20261209T160000Z'));
  assert.ok(l.includes('DESCRIPTION:Temas: OSPF\\, EIGRP'));
  assert.ok(l.includes('URL:https://orbit.test/dia'));
});

prueba('Entrega: "Vence: …" en el momento exacto, sin repetir la materia', () => {
  const e = tareaAIcs({
    id: 't2', titulo: 'Informe de Redes II', tipo: 'entrega', fechaLimite: en(12, 10, '23:59'), horaDefinida: true, duracionMin: null,
    descripcion: null, materia: 'Redes II', modificadoEn: AHORA,
  }, ZONA, null);
  const l = lineas(cal([e]));
  assert.ok(l.includes('SUMMARY:Vence: Informe de Redes II'));
  assert.ok(l.includes('DTSTART:20261211T035900Z'));
  assert.ok(!l.some((x) => x.startsWith('DTEND')), 'un vencimiento no tiene fin');
});

prueba('Sin hora definida: todo el día (la hora interna no se muestra)', () => {
  const e = tareaAIcs({
    id: 't3', titulo: 'Exposición', tipo: 'exposicion', fechaLimite: en(12, 15, '08:00'), horaDefinida: false, duracionMin: null,
    descripcion: null, materia: null, modificadoEn: AHORA,
  }, ZONA, null);
  const l = lineas(cal([e]));
  assert.ok(l.includes('DTSTART;VALUE=DATE:20261215') && l.includes('DTEND;VALUE=DATE:20261216'));
  assert.ok(!l.includes('BEGIN:VTIMEZONE'), 'sin horas locales no hace falta zona');
});

prueba('Evento sin fin: 1 h; bloques: "Estudiar" y "Repasar"', () => {
  const ev = eventoAIcs({ id: 'e1', titulo: 'Feria', inicio: en(12, 5, '09:00'), fin: null, ubicacion: null, descripcion: null, materia: null, modificadoEn: AHORA });
  assert.equal((ev.fin as { fecha: Date }).fecha.getTime() - en(12, 5, '09:00').getTime(), 3_600_000);
  const b = { id: 'b1', inicio: en(12, 8, '20:00'), fin: en(12, 8, '21:00'), tarea: 'Parcial 2', materia: 'Redes II', modificadoEn: AHORA };
  assert.equal(bloqueAIcs({ ...b, motivo: 'estudio' }, null).resumen, 'Estudiar: Parcial 2 · Redes II');
  assert.equal(bloqueAIcs({ ...b, motivo: 'repaso' }, null).resumen, 'Repasar: Parcial 2 · Redes II');
  assert.equal(conMateria('Examen de redes 2', 'Redes II'), 'Examen de redes 2');
});

prueba('Calendario: CRLF, UID con el sello de Orbit y sin alarmas', () => {
  const texto = cal([eventoAIcs({ id: 'e2', titulo: 'Defensa', inicio: en(12, 5, '09:00'), fin: en(12, 5, '10:00'), ubicacion: null, descripcion: null, materia: null, modificadoEn: AHORA })]);
  assert.ok(texto.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n') && texto.endsWith('END:VCALENDAR\r\n'));
  assert.ok(!/[^\r]\n/.test(texto), 'todo salto es CRLF');
  assert.ok(lineas(texto).includes(`UID:evento-e2${SUFIJO_UID}`));
  assert.ok(!texto.includes('VALARM'));
});

prueba('Preferencias: todo incluido por defecto; cambio parcial; rechaza texto', () => {
  assert.deepEqual(leerPreferenciasCalendario(null), CALENDARIO_POR_DEFECTO);
  const r = normalizarPreferenciasCalendario({ estudio: false }, CALENDARIO_POR_DEFECTO);
  assert.ok(r.ok);
  if (r.ok) assert.deepEqual(r.incluye, { clases: true, actividades: true, estudio: false });
  assert.equal(normalizarPreferenciasCalendario({ clases: 'si' }, CALENDARIO_POR_DEFECTO).ok, false);
});

prueba('Enlace: token de 32 letras; webcal y Google listos', () => {
  const t = nuevoToken();
  assert.ok(tokenValido(t) && t !== nuevoToken());
  assert.equal(tokenValido('../../etc'), false);
  const e = enlacesDe(t, 'https://orbit.test');
  assert.equal(e.url, `https://orbit.test/api/calendario/${t}.ics`);
  assert.equal(e.webcal, `webcal://orbit.test/api/calendario/${t}.ics`);
  assert.ok(e.google.startsWith('https://calendar.google.com/calendar/render?cid=webcal%3A%2F%2Forbit.test'));
});

console.log(fallas ? `\n${fallas} de ${total} prueba(s) fallaron` : `\nTodas las pruebas pasaron (${total})`);
process.exit(fallas ? 1 : 0);
