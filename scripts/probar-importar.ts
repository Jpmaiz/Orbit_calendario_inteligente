/**
 * Pruebas de importar calendarios (D27), sin base de datos ni IA real.
 * Usa .ics de ejemplo de Google Calendar, Moodle y Outlook (scripts/datos-importar/).
 * Uso: npx tsx scripts/probar-importar.ts
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zipSync, strToU8 } from 'fflate';
import { ErrorLectura, leerTodo, textosDeArchivo } from '@/lib/importar/lector';
import { academicoPorPalabras, clasificar, limpiarTitulo, tipoPorPalabras, type Candidato } from '@/lib/importar/clasificar';
import { armarVista, leerCategoria, materiaAbreviada, necesitanIA, nombreMateriaDe, paraElFront, resumir, type ContextoImportacion, type LecturaIA } from '@/lib/importar/vista';
import { consultaDe, leerRespuesta, promptClasificar } from '@/lib/importar/iaPregunta';
import { validarDecisiones } from '@/lib/importar/guardar';
import { ErrorEnlace, ipPrivada, normalizarEnlace } from '@/lib/importar/enlace';
import { armarCalendario } from '@/lib/calendario/ics';
import { claseAIcs, tareaAIcs } from '@/lib/calendario/exportar';
import { instanteEnZona } from '@/lib/fechas/resolverFecha';
import { partesEnZona } from '@/lib/borrador/enriquecer';

const Z = 'America/La_Paz';
const en = (m: number, d: number, h: string, y = 2026) => instanteEnZona({ y, m, d }, h, Z);
const AHORA = en(12, 1, '10:00'); // martes 1 de diciembre de 2026
const VENTANA = { zona: Z, ventanaDesde: en(11, 30, '00:00'), ventanaHasta: en(4, 1, '00:00', 2027) };
const archivo = (n: string) => readFileSync(`scripts/datos-importar/${n}.ics`, 'utf8');
const TEXTOS = ['google', 'moodle', 'outlook'].map(archivo);

let fallas = 0, total = 0;
function prueba(nombre: string, fn: () => void) {
  total++;
  try { fn(); console.log(`✓ ${nombre}`); } catch (e) { fallas++; console.log(`✗ ${nombre}: ${(e as Error).message}`); }
}

const leido = leerTodo(TEXTOS, VENTANA);
const { candidatos, ignorados } = clasificar(leido.eventos, { zona: Z, ahora: AHORA });
const por = (titulo: string, clase?: Candidato['clase']) => {
  const c = candidatos.find((x) => x.titulo === titulo && (!clase || x.clase === clase));
  assert.ok(c, `no está «${titulo}»`);
  return c!;
};

const MATERIAS = [
  { id: 'm-redes', nombre: 'Redes de Computadoras II', codigo: 'SIS-311' },
  { id: 'm-datos', nombre: 'Ingeniería de Datos', codigo: null },
  { id: 'm-arq', nombre: 'Arquitectura de Software', codigo: null },
  { id: 'm-alg', nombre: 'Análisis de Algoritmos', codigo: null },
  { id: 'm-taller', nombre: 'Taller de Sistemas de Información', codigo: null },
  { id: 'm-io', nombre: 'Investigación Operativa II', codigo: null },
];
const clase = (id: string, titulo: string, materiaId: string, dia: number, a: string, b: string) => ({
  id, titulo, materiaId, diaSemana: dia, horaInicio: a, horaFin: b, vigenteDesde: en(8, 3, '00:00'), vigenteHasta: en(12, 12, '23:59'),
  uidExterno: null as string | null, eliminadoEn: null as Date | null,
});
function contexto(cambios: Partial<ContextoImportacion> = {}): ContextoImportacion {
  return {
    zona: Z, ahora: AHORA, materias: MATERIAS, alias: [], periodo: { nombre: 'II/2026', inicio: en(8, 3, '00:00'), fin: en(12, 12, '23:59') },
    clases: [
      clase('k1', 'Redes de Computadoras II', 'm-redes', 1, '09:00', '10:30'), clase('k2', 'Redes de Computadoras II', 'm-redes', 3, '09:00', '10:30'),
      clase('k3', 'Ingeniería de Datos', 'm-datos', 1, '17:45', '19:15'),
      clase('k4', 'Taller de Sistemas de Información', 'm-taller', 2, '15:00', '16:30'), clase('k5', 'Taller de Sistemas de Información', 'm-taller', 4, '15:00', '16:30'),
    ],
    eventos: [],
    tareas: [{ id: 't1', titulo: 'Parcial 2', tipo: 'examen', fechaLimite: en(12, 9, '10:00'), horaDefinida: true, materiaId: 'm-redes', materiaNombre: 'Redes de Computadoras II', estado: 'pendiente', uidExterno: null, eliminadoEn: null }],
    ...cambios,
  };
}

// ─────────────────────────── Lectura ───────────────────────────
prueba('Lee Google, Moodle y Outlook con sus nombres de calendario', () => {
  assert.deepEqual(leido.calendarios, ['Juan Pablo', 'Moodle UCB', 'Calendario']);
  assert.equal(leido.fallidos, 0);
});

prueba('Zonas: VTIMEZONE de Google, nombre de Windows de Outlook y UTC de Moodle dan la hora local correcta', () => {
  const redes = leido.eventos.find((e) => e.uid === 'redes1@google.com' && !e.excepcion)!;
  assert.equal(redes.inicio.toISOString(), '2026-08-03T13:00:00.000Z'); // 09:00 en Bolivia
  const arq = leido.eventos.find((e) => e.titulo === 'Arquitectura de Software' && e.uid.endsWith('A0B1'))!;
  assert.deepEqual(partesEnZona(arq.inicio, Z), { diaSemana: 2, hhmm: '09:45' });
  const informe = leido.eventos.find((e) => e.uid === '1001@moodle.ucb.edu.bo')!;
  assert.deepEqual(partesEnZona(informe.inicio, Z), { diaSemana: 3, hhmm: '23:59' }); // miércoles 9, 23:59
});

prueba('Todo el día: un solo día y varios días (DTEND no incluido)', () => {
  const proy = leido.eventos.find((e) => e.uid === 'proy@google.com')!;
  assert.ok(proy.todoElDia);
  assert.deepEqual(proy.diaInicio, { y: 2026, m: 12, d: 11 });
  assert.deepEqual(proy.diaFin, { y: 2026, m: 12, d: 11 });
  const vac = leido.eventos.find((e) => e.uid === 'vac@google.com')!;
  assert.deepEqual(vac.diaFin, { y: 2027, m: 1, d: 3 });
});

prueba('.zip de Google: lee cada .ics y descarta lo demás; un archivo que no es calendario da un error claro', () => {
  const zip = zipSync({ 'Juan Pablo_gmail.ics': strToU8(TEXTOS[0]), 'Moodle.ics': strToU8(TEXTOS[1]), 'leeme.txt': strToU8('hola') });
  assert.equal(textosDeArchivo(zip).length, 2);
  assert.throws(() => leerTodo(['<html>no</html>'], VENTANA), ErrorLectura);
  assert.throws(() => textosDeArchivo(zipSync({ 'a.txt': strToU8('x') })), /ningún calendario/);
});

// ─────────────────────────── Clasificar (sin IA) ───────────────────────────
prueba('Se descarta: lo pasado, lo lejano, lo de Orbit, lo cancelado, lo diario, los "se abre" y las excepciones', () => {
  assert.deepEqual(ignorados, { pasados: 1, lejanos: 1, deOrbit: 1, cancelados: 1, diarios: 1, aperturas: 1, excepciones: 1 });
});

prueba('Clases: repetición semanal → clase fija; mismo nombre y hora en varios días → una sola con esos días', () => {
  const redes = candidatos.filter((c) => c.titulo === 'Redes de Computadoras II');
  assert.equal(redes.length, 2); // lun-mié 09:00–10:30 y vie 09:00–09:45
  const lm = redes.find((c) => c.horaFin === '10:30')!;
  assert.deepEqual(lm.diasSemana, [1, 3]);
  assert.equal(lm.hora, '09:00');
  assert.equal(lm.uidPorDia[1], 'redes1@google.com|1');
  assert.deepEqual(por('CrossFit').diasSemana, [1, 2, 3, 4, 5]);
  assert.equal(por('CrossFit').vigenciaHasta, null);
  assert.deepEqual(por('Taller de Sistemas de Información').diasSemana, [2, 4]);
});

prueba('Clase copiada a mano 4 semanas → una clase fija desde la primera hasta la última', () => {
  const t = por('Tutoría Algoritmos');
  assert.equal(t.clase, 'evento_fijo');
  assert.equal(t.pista, 'copias');
  assert.deepEqual(t.diasSemana, [1]);
  assert.equal(t.vigenciaDesde!.toISOString(), en(11, 16, '00:00').toISOString());
  assert.equal(t.vigenciaHasta!.toISOString(), en(12, 7, '23:59').toISOString());
});

prueba('Actividades por palabra: examen con su duración, entrega de Moodle limpia, proyecto de todo el día', () => {
  const parcial = por('Parcial 2 Redes');
  assert.equal(parcial.tipo, 'examen');
  assert.equal(parcial.duracionMin, 120);
  const informe = por('Informe de laboratorio 3');
  assert.equal(informe.tipo, 'entrega');
  assert.equal(informe.categoria, 'SIS-311 Redes de Computadoras II (P1)');
  assert.equal(por('Cuestionario 2').tipo, 'examen');
  assert.equal(por('Assignment 4').tipo, 'entrega');
  const proy = por('Entrega proyecto Taller');
  assert.equal(proy.tipo, 'proyecto');
  assert.equal(proy.horaDefinida, false);
  assert.deepEqual(partesEnZona(proy.inicio!, Z).hhmm, '23:59');
});

prueba('Eventos: el cumpleaños anual aparece una vez en la ventana; las vacaciones son de varios días', () => {
  assert.equal(candidatos.filter((c) => c.titulo === 'Cumpleaños de Ana').length, 1);
  assert.equal(por('Cumpleaños de Ana').academico, false);
  const vac = por('Vacaciones de fin de año');
  assert.equal(vac.fin!.toISOString(), en(1, 3, '23:59', 2027).toISOString());
});

prueba('Palabras: tipos, títulos de Moodle y lo personal ("Control médico" no es un examen)', () => {
  assert.equal(tipoPorPalabras('Defensa de proyecto final'), 'exposicion');
  assert.equal(tipoPorPalabras('Control médico'), null);
  assert.equal(tipoPorPalabras('Entrega de informe'), 'entrega');
  assert.equal(tipoPorPalabras('Feria de proyectos'), null);
  assert.equal(limpiarTitulo('«Tarea 1» vence'), 'Tarea 1');
  assert.equal(limpiarTitulo('Assignment 4 is due'), 'Assignment 4');
  assert.equal(limpiarTitulo('Se cierra Cuestionario 2'), 'Cuestionario 2');
  assert.equal(academicoPorPalabras('Gimnasio', null), false);
  assert.equal(academicoPorPalabras('Reunión de grupo Redes', null), true);
  assert.equal(academicoPorPalabras('Algo', null), null);
});

prueba('Materia: categoría de Moodle, "· Práctica", tutorías y abreviaturas', () => {
  assert.deepEqual(leerCategoria('SIS-311 Redes de Computadoras II (P1)'), { nombre: 'Redes de Computadoras II', codigo: 'SIS-311' });
  assert.equal(nombreMateriaDe('Redes II · Práctica'), 'Redes II');
  assert.equal(nombreMateriaDe('Tutoría Algoritmos'), 'Algoritmos');
  assert.equal(materiaAbreviada('Ing Datos', MATERIAS)?.id, 'm-datos');
  assert.equal(materiaAbreviada('Arq Software', MATERIAS)?.id, 'm-arq');
  assert.equal(materiaAbreviada('IO II', MATERIAS)?.id, 'm-io');
  assert.equal(materiaAbreviada('IO III', MATERIAS), null);
  assert.equal(materiaAbreviada('CrossFit', MATERIAS), null);
});

// ─────────────────────────── Vista (cruce con Orbit) ───────────────────────────
const ctx = contexto();
const IA = new Map<number, LecturaIA>([
  [por('Lab 3 BD').n, { academico: true, clase: 'tarea', tipo: 'entrega', materiaId: null }],
  [por('Clase virtual - Ing Datos').n, { academico: true, clase: 'evento', tipo: null, materiaId: 'm-datos' }],
]);
const items = armarVista(candidatos, ctx, IA);
const item = (titulo: string, horaFin?: string) => {
  const i = items.find((x) => x.titulo === titulo && (!horaFin || x.horaFin === horaFin));
  assert.ok(i, `no está «${titulo}»`);
  return i!;
};

prueba('La IA solo ve lo dudoso: no lo personal ni lo que ya tiene materia segura', () => {
  const pedir = necesitanIA(candidatos, ctx).map((c) => c.titulo);
  assert.ok(pedir.includes('Lab 3 BD') && pedir.includes('Clase virtual - Ing Datos'));
  assert.ok(!pedir.includes('Cena con la familia') && !pedir.includes('CrossFit') && !pedir.includes('Informe de laboratorio 3'));
  assert.ok(!pedir.includes('Redes de Computadoras II'));
});

prueba('Clase que ya está (foto del horario) → "Ya está en tu horario", sin marcar', () => {
  const redes = item('Redes de Computadoras II', '10:30');
  assert.equal(redes.estado, 'ya_esta');
  assert.equal(redes.incluir, false);
  assert.deepEqual(redes.interno.clases.map((k) => k.id), ['k1', 'k2']);
  assert.equal(item('Redes de Computadoras II', '09:45').estado, 'nuevo'); // el viernes no estaba
});

prueba('Abreviatura a la misma hora que su clase → la reconoce sin IA ("Ing Datos" = Ingeniería de Datos)', () => {
  const sinIA = armarVista(candidatos, ctx, new Map());
  const d = sinIA.find((x) => x.titulo === 'Ing Datos')!;
  assert.equal(d.estado, 'ya_esta');
  assert.equal(d.materiaPropuesta.accion, 'vincular');
  if (d.materiaPropuesta.accion === 'vincular') assert.equal(d.materiaPropuesta.materiaId, 'm-datos');
});

prueba('Horario cambiado (Taller pasó de 15:00 a 16:00) → se pregunta antes de cambiarlo', () => {
  const t = item('Taller de Sistemas de Información');
  assert.equal(t.estado, 'horario_cambio');
  assert.equal(t.incluir, false);
  assert.match(t.detalle!, /15:00–16:30 → 16:00–17:30/);
  assert.deepEqual(t.interno.clases.map((k) => k.accion), ['cambia', 'cambia']);
});

prueba('Sesión de una clase ("Clase virtual – Ing Datos" el lunes a su hora) → "Es tu clase de…"', () => {
  const v = item('Clase virtual - Ing Datos');
  assert.equal(v.estado, 'ya_esta');
  assert.equal(v.detalle, 'Es tu clase de Ingeniería de Datos');
});

prueba('Tarea que ya existe por un mensaje ("Parcial 2" de Redes) → "Ya está en Orbit"', () => {
  const p = item('Parcial 2 Redes');
  assert.equal(p.estado, 'ya_esta');
  assert.equal(p.interno.referencia?.id, 't1');
});

prueba('Materias: Moodle por código, título con palabra única, tutoría → Algoritmos; nada personal tiene materia', () => {
  const m = (t: string) => { const p = item(t).materiaPropuesta; return p.accion === 'vincular' ? p.materiaId : p.accion; };
  assert.equal(m('Informe de laboratorio 3'), 'm-redes');
  assert.equal(m('Assignment 4'), 'm-arq');
  assert.equal(m('Entrega proyecto Taller'), 'm-taller');
  assert.equal(m('Tutoría Algoritmos'), 'm-alg');
  assert.equal(m('CrossFit'), 'ninguna');
  assert.equal(m('Cena con la familia'), 'ninguna');
});

prueba('La IA completa lo dudoso ("Lab 3 BD" es una entrega) y el tipo queda para confirmar', () => {
  const l = item('Lab 3 BD');
  assert.equal(l.clase, 'tarea');
  assert.equal(l.tipo, 'entrega');
  assert.equal(l.tipoSeguro, false);
  assert.equal(l.origen, 'ia');
});

prueba('Grupos y marcado por defecto: lo personal suelto viene apagado; la rutina semanal, encendida', () => {
  assert.equal(item('Cena con la familia').grupo, 'personales');
  assert.equal(item('Cena con la familia').incluir, false);
  assert.equal(item('Cumpleaños de Ana').incluir, false);
  assert.equal(item('CrossFit').grupo, 'horario');
  assert.equal(item('CrossFit').incluir, true);
  assert.deepEqual(resumir(items), { horario: 6, actividades: 5, eventos: 0, personales: 3, yaEstan: 4, cambios: 1 });
});

prueba('Reimportar el mismo archivo: lo importado se reconoce por su UID; si cambió la fecha, "Cambió…"', () => {
  const informe = por('Informe de laboratorio 3');
  const ctx2 = contexto({
    tareas: [...contexto().tareas, {
      id: 't9', titulo: 'Informe de laboratorio 3', tipo: 'entrega', fechaLimite: en(12, 8, '23:59'), horaDefinida: true,
      materiaId: 'm-redes', materiaNombre: 'Redes de Computadoras II', estado: 'pendiente', uidExterno: informe.uid, eliminadoEn: null,
    }],
  });
  const it = armarVista(candidatos, ctx2, IA).find((x) => x.titulo === 'Informe de laboratorio 3')!;
  assert.equal(it.estado, 'actualiza');
  assert.match(it.detalle!, /Cambió la fecha/);
  // Si el usuario la había borrado, no vuelve sola
  const ctx3 = contexto({ tareas: [{ ...ctx2.tareas[1], fechaLimite: informe.inicio!, eliminadoEn: AHORA }] });
  const b = armarVista(candidatos, ctx3, IA).find((x) => x.titulo === 'Informe de laboratorio 3')!;
  assert.equal(b.estado, 'borrado');
  assert.equal(b.incluir, false);
});

prueba('Lo que viaja al front no lleva UIDs ni datos internos', () => {
  const f = paraElFront(items[0]) as Record<string, unknown>;
  assert.equal(f.interno, undefined);
  assert.ok(!JSON.stringify(items.map(paraElFront)).includes('@google.com'));
});

// ─────────────────────────── IA ───────────────────────────
prueba('A la IA van solo títulos y categorías (sin descripciones), y su respuesta se valida', () => {
  const consultas = [por('Parcial 2 Redes'), por('Lab 3 BD')].map(consultaDe);
  const prompt = promptClasificar(consultas, MATERIAS.map((m) => m.nombre));
  assert.ok(!prompt.includes('calculadora') && prompt.includes('Lab 3 BD'));
  const n = por('Lab 3 BD').n;
  const r = leerRespuesta({ eventos: [
    { i: n, academico: true, clase: 'tarea', tipo: 'entrega', materia: 'ingeniería de datos' },
    { i: 999, academico: true, clase: 'tarea', tipo: 'examen', materia: null },             // no se mandó
    { i: por('Parcial 2 Redes').n, academico: true, clase: 'tarea', tipo: 'otro', materia: 'Física' }, // tipo y materia inválidos
  ] }, new Set(consultas.map((c) => c.i)), MATERIAS);
  assert.deepEqual(r.get(n), { academico: true, clase: 'tarea', tipo: 'entrega', materiaId: 'm-datos' });
  assert.equal(r.has(999), false);
  assert.deepEqual(r.get(por('Parcial 2 Redes').n), { academico: true, clase: null, tipo: null, materiaId: null });
});

// ─────────────────────────── Confirmar y enlaces ───────────────────────────
prueba('Confirmar: valida índices, tipo, materia y "es la misma"', () => {
  const ok = validarDecisiones({ importacionId: 'x', items: [{ indice: 0 }, { indice: 3, materia: { accion: 'crear', nombre: 'Algoritmos' }, tipo: 'examen', esLaMisma: false }] });
  assert.ok(ok.ok);
  if (ok.ok) assert.deepEqual(ok.decisiones.get(3), { indice: 3, materia: { accion: 'crear', nombre: 'Algoritmos', codigo: null }, tipo: 'examen', esLaMisma: false });
  assert.equal(validarDecisiones({ importacionId: 'x', items: [{ indice: 0 }, { indice: 0 }] }).ok, false);
  assert.equal(validarDecisiones({ importacionId: 'x', items: [{ indice: 1, tipo: 'parcial' }] }).ok, false);
  assert.equal(validarDecisiones({ items: [] }).ok, false);
});

prueba('Enlaces: webcal → https; nada de localhost, redes internas, file: ni contraseñas', () => {
  assert.equal(normalizarEnlace('webcal://moodle.ucb.edu.bo/calendar/export.php?t=1').protocol, 'https:');
  for (const malo of ['http://localhost:3000/a.ics', 'https://10.0.0.5/a.ics', 'http://192.168.1.10/a.ics', 'file:///etc/passwd', 'https://user:pass@x.com/a.ics', 'http://[::1]/a.ics', 'https://169.254.169.254/latest']) {
    assert.throws(() => normalizarEnlace(malo), ErrorEnlace, malo);
  }
  assert.equal(ipPrivada('172.20.1.1'), true);
  assert.equal(ipPrivada('8.8.8.8'), false);
  assert.equal(ipPrivada('::ffff:127.0.0.1'), true);
});

prueba('Sin bucle: un calendario exportado por Orbit vuelve a entrar vacío', () => {
  const texto = armarCalendario([
    claseAIcs({ id: 'c1', titulo: 'Redes II', diaSemana: 1, horaInicio: '09:00', horaFin: '10:30', ubicacion: null, vigenteDesde: en(8, 3, '00:00'), vigenteHasta: en(12, 12, '00:00'), materia: 'Redes II', modificadoEn: AHORA }, Z, AHORA)!,
    tareaAIcs({ id: 't1', titulo: 'Parcial 2', tipo: 'examen', fechaLimite: en(12, 9, '10:00'), horaDefinida: true, duracionMin: 120, descripcion: null, materia: 'Redes II', modificadoEn: AHORA }, Z, null),
  ], { nombre: 'Orbit', zona: Z, ahora: AHORA });
  const r = clasificar(leerTodo([texto], VENTANA).eventos, { zona: Z, ahora: AHORA });
  assert.equal(r.candidatos.length, 0);
  assert.equal(r.ignorados.deOrbit, 2);
});

console.log(fallas ? `\n${fallas} de ${total} prueba(s) fallaron` : `\nTodas las pruebas pasaron (${total})`);
process.exit(fallas ? 1 : 0);
