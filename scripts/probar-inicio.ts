/**
 * Pruebas de la entrega final, sin base de datos: preguntas iniciales (D29), Orbit para profesionales con días hábiles
 * y horas por proyecto (D30), foto de perfil y confirmación de correo (D31).
 * Uso: npx tsx scripts/probar-inicio.ts
 */
import assert from 'node:assert/strict';
import { aplicarRespuestas, PREGUNTAS, recomendarModo, validarRespuestas, type Respuestas } from '@/lib/usuarios/inicio';
import { RITMO_POR_DEFECTO } from '@/lib/usuarios/ritmo';
import { AVISOS_POR_DEFECTO } from '@/lib/avisos/preferencias';
import { funcionesDe, leerModo, VOCABULARIO } from '@/lib/usuarios/modo';
import { TIPOS } from '@/lib/validacion/tarea';
import { esFecha, fechaLarga, hoyEn, sumarDiasHabiles } from '@/lib/plazos/habiles';
import { FERIADOS } from '@/lib/plazos/feriados';
import { horasACsv, resumirHoras, semanaDe, type BloqueHoras } from '@/lib/plan/horas';
import { errorDeStorage, rutaDeUrl, tipoPorFirma, validarFoto } from '@/lib/usuarios/foto';
import { esCorreo, mensajeAuth, tipoConfirmacion } from '@/lib/usuarios/auth';

const Z = 'America/La_Paz';

let fallas = 0, total = 0;
function prueba(nombre: string, fn: () => void) {
  total++;
  try { fn(); console.log(`✓ ${nombre}`); } catch (e) { fallas++; console.log(`✗ ${nombre}: ${(e as Error).message}`); }
}
const valida = (v: unknown) => {
  const r = validarRespuestas(v);
  if (!r.ok) throw new Error(`debía ser válida: ${r.error}`);
  return r.valor;
};
const aplica = (r: Respuestas, ritmo = RITMO_POR_DEFECTO, avisos = AVISOS_POR_DEFECTO) => {
  const a = aplicarRespuestas(r, ritmo, avisos);
  if (!a.ok) throw new Error(`debía aplicarse: ${a.error}`);
  return a.valor;
};

// ───────────── Preguntas iniciales (D29) ─────────────

prueba('Preguntas: ids únicos y cada opción que se muestra es aceptada por la validación', () => {
  const ids = PREGUNTAS.map((p) => p.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const p of PREGUNTAS) {
    for (const o of p.opciones) {
      const base: Record<string, unknown> = { dedicacion: 'trabajo' };
      if (p.id === 'dedicacion') base.dedicacion = o.valor;
      else if (p.id === 'diasLibres' || p.id === 'dificultades') base[p.id] = [o.valor];
      else base[p.id] = o.valor;
      assert.ok(validarRespuestas(base).ok, `${p.id} = ${o.valor}`);
    }
  }
});

prueba('Validación: dedicación obligatoria; área solo si trabaja; momentos distintos; horario en pareja', () => {
  assert.equal(validarRespuestas({}).ok, false);
  assert.equal(validarRespuestas({ dedicacion: 'jubilado' }).ok, false);
  assert.equal(valida({ dedicacion: 'estudio', area: 'derecho' }).area, undefined, 'un estudiante no tiene área');
  assert.equal(valida({ dedicacion: 'ambos', area: 'salud' }).area, 'salud');
  assert.equal(validarRespuestas({ dedicacion: 'trabajo', area: 'astronauta' }).ok, false);
  const mismo = validarRespuestas({ dedicacion: 'estudio', rindeMejor: 'noche', cuestaMas: 'noche' });
  assert.ok(!mismo.ok && mismo.error.includes('distintos'));
  assert.ok(validarRespuestas({ dedicacion: 'estudio', rindeMejor: 'no_se', cuestaMas: 'no_se' }).ok);
  assert.equal(validarRespuestas({ dedicacion: 'estudio', desde: '08:00' }).ok, false, 'desde sin hasta');
  assert.equal(validarRespuestas({ dedicacion: 'estudio', desde: '08:00', hasta: '09:00' }).ok, false, 'menos de 2 h');
  assert.equal(validarRespuestas({ dedicacion: 'estudio', diasLibres: [1, 2, 3, 4, 5, 6, 7] }).ok, false);
  assert.deepEqual(valida({ dedicacion: 'estudio', diasLibres: [7, 6, 6] }).diasLibres, [6, 7]);
  assert.deepEqual(valida({ dedicacion: 'estudio', dificultades: ['olvidar', 'entregas', 'olvidar'] }).dificultades, ['entregas', 'olvidar']);
  assert.equal(validarRespuestas({ dedicacion: 'estudio', dificultades: ['procrastinar'] }).ok, false);
  assert.equal(valida({ dedicacion: 'estudio', area: null, rindeMejor: null }).rindeMejor, undefined, 'null = saltada');
});

prueba('Recomendación: trabajo → profesional (con el motivo de su área); estudio y "ambos" → estudiante', () => {
  const pro = recomendarModo({ dedicacion: 'trabajo', area: 'derecho' });
  assert.equal(pro.modo, 'profesional');
  assert.ok(pro.motivo.includes('días hábiles'));
  assert.ok(pro.incluye.length >= 3);
  assert.equal(recomendarModo({ dedicacion: 'estudio' }).modo, 'estudiante');
  const ambos = recomendarModo({ dedicacion: 'ambos', area: 'ingenieria' });
  assert.equal(ambos.modo, 'estudiante');
  assert.ok(ambos.motivo.includes('compromiso fijo'));
});

prueba('Aplicar: cada respuesta cambia el ritmo y los avisos, con su frase en "Entendí esto"', () => {
  const a = aplica(valida({
    dedicacion: 'estudio', rindeMejor: 'noche', cuestaMas: 'manana', desde: '08:00', hasta: '23:00',
    horasDia: 3, diasLibres: [6, 7], dificultades: ['entregas', 'olvidar'],
  }), RITMO_POR_DEFECTO, { bloques: false, manana: false });
  assert.deepEqual(a.ritmo.energia, { manana: 'baja', mediodia: 'normal', tarde: 'normal', noche: 'alta' });
  assert.equal(a.ritmo.energiaPreguntada, true, 'las preguntas de energía no se repiten');
  assert.equal(a.ritmo.desde, '08:00');
  assert.equal(a.ritmo.hasta, '23:00');
  assert.equal(a.ritmo.maxHorasDia, 3);
  assert.deepEqual(a.ritmo.diasLibres, [6, 7]);
  assert.deepEqual(a.avisos, { bloques: true, manana: true });
  assert.equal(a.sugerirAvisos, true);
  assert.equal(a.primerPaso.accion, 'subir_horario');
  assert.ok(a.resumen.includes('Te propondré lo más pesado en la noche, cuando rindes mejor.'));
  assert.ok(a.resumen.includes('Evitaré lo difícil en la mañana.'));
  assert.ok(a.resumen.includes('Solo te propondré bloques de estudio entre las 08:00 y las 23:00.'));
  assert.ok(a.resumen.includes('Los sábados y domingos quedan libres.'));
});

prueba('Aplicar: lo que no respondió conserva lo que ya tenía; "no sé" deja la energía normal', () => {
  const actual = { ...RITMO_POR_DEFECTO, maxHorasDia: 6, diasLibres: [7] };
  const a = aplica(valida({ dedicacion: 'trabajo', rindeMejor: 'no_se' }), actual);
  assert.equal(a.ritmo.maxHorasDia, 6);
  assert.deepEqual(a.ritmo.diasLibres, [7]);
  assert.deepEqual(a.ritmo.energia, RITMO_POR_DEFECTO.energia);
  assert.equal(a.ritmo.energiaPreguntada, true);
  assert.equal(a.sugerirAvisos, false);
  assert.deepEqual(aplica(valida({ dedicacion: 'estudio' })).ritmo, RITMO_POR_DEFECTO, 'sin respuestas no cambia nada');
});

prueba('Solo 3 preguntas (dedicación, ritmo y horario) y pasos para los dos modos', () => {
  assert.deepEqual(PREGUNTAS.map((p) => p.id), ['dedicacion', 'rindeMejor', 'horario']);
  const a = aplica(valida({ dedicacion: 'trabajo' }));
  assert.equal(a.pasos.profesional.primerPaso.accion, 'importar_calendario');
  assert.equal(a.pasos.estudiante.primerPaso.accion, 'subir_horario');
  assert.deepEqual(a.primerPaso, a.pasos.profesional.primerPaso);
});

prueba('Aplicar en modo profesional: las frases usan sus palabras y el primer paso es traer el calendario', () => {
  const a = aplica(valida({ dedicacion: 'trabajo', desde: '09:00', hasta: '19:00', dificultades: ['empezar', 'organizar'] }));
  assert.equal(a.recomendacion.modo, 'profesional');
  assert.equal(a.primerPaso.accion, 'importar_calendario');
  assert.ok(a.resumen.includes('Solo te propondré bloques de enfoque entre las 09:00 y las 19:00.'));
  assert.ok(a.resumen.some((f) => f.startsWith('Cada pendiente tendrá su plan')));
  assert.ok(a.resumen.some((f) => f.includes('compromisos fijos, fechas importantes y bloques de enfoque')));
  const ambos = aplica(valida({ dedicacion: 'ambos' }));
  assert.ok(ambos.otrosPasos.some((p) => p.accion === 'agregar_compromiso'), 'estudia y trabaja: agregar su horario de trabajo');
});

// ───────────── Modo profesional (D30) ─────────────

prueba('Modo: valor raro = estudiante; mismas palabras en los dos modos; funciones según el modo', () => {
  assert.equal(leerModo('profesional'), 'profesional');
  assert.equal(leerModo('admin'), 'estudiante');
  assert.equal(leerModo(null), 'estudiante');
  assert.deepEqual(Object.keys(VOCABULARIO.profesional).sort(), Object.keys(VOCABULARIO.estudiante).sort());
  assert.equal(VOCABULARIO.profesional.materia, 'Proyecto');
  // Cada tipo de actividad tiene nombre en los dos modos, y en profesional ningún tipo se llama igual que el agrupador
  for (const modo of ['estudiante', 'profesional'] as const) assert.deepEqual(Object.keys(VOCABULARIO[modo].tipos).sort(), [...TIPOS].sort());
  assert.ok(!(Object.values(VOCABULARIO.profesional.tipos) as string[]).includes(VOCABULARIO.profesional.materia));
  assert.equal(VOCABULARIO.profesional.tipos.proyecto, 'Trabajo largo');
  assert.equal(VOCABULARIO.profesional.examen, 'Fecha importante');
  assert.equal(funcionesDe('profesional').plazosHabiles, true);
  assert.equal(funcionesDe('estudiante').plazosHabiles, false);
  assert.equal(funcionesDe('estudiante').horasPorMateria, true);
});

prueba('Días hábiles: cuenta desde el día siguiente y salta fines de semana', () => {
  const r = sumarDiasHabiles('2026-12-17', 5); // jueves
  assert.equal(r.fecha, '2026-12-24');         // vie 18, lun 21, mar 22, mié 23, jue 24
  assert.equal(r.finesDeSemana, 2);
  assert.equal(r.diasCorridos, 7);
  assert.equal(r.fechaTexto, 'jueves 24 de diciembre de 2026');
  assert.equal(r.explicacion, 'Se saltaron 2 días de fin de semana.');
});

prueba('Días hábiles: salta feriados (Navidad, Año Nuevo); un feriado en sábado cuenta como fin de semana', () => {
  const navidad = sumarDiasHabiles('2026-12-17', 6);
  assert.equal(navidad.fecha, '2026-12-28');
  assert.deepEqual(navidad.feriados, [{ fecha: '2026-12-25', nombre: 'Navidad' }]);
  assert.equal(navidad.explicacion, 'Se saltaron 4 días de fin de semana y 1 feriado (Navidad).');
  assert.equal(sumarDiasHabiles('2026-12-30', 2).fecha, '2027-01-04'); // jue 31, (vie 1 feriado), lun 4
  const trabajo = sumarDiasHabiles('2027-04-30', 1); // viernes; el 1 de mayo de 2027 es sábado
  assert.equal(trabajo.fecha, '2027-05-03');
  assert.equal(trabajo.feriados.length, 0);
  assert.equal(trabajo.finesDeSemana, 2);
});

prueba('Días hábiles: Carnaval de 2027 y el feriado departamental de Cochabamba solo si se pide', () => {
  assert.equal(sumarDiasHabiles('2027-02-05', 1).fecha, '2027-02-10'); // vie → (sáb, dom, lun y mar de Carnaval) → mié
  assert.equal(sumarDiasHabiles('2027-09-13', 1).fecha, '2027-09-14');
  assert.equal(sumarDiasHabiles('2027-09-13', 1, { departamento: 'cochabamba' }).fecha, '2027-09-15');
});

prueba('Días hábiles: avisa cuando pasa la última fecha con feriados y rechaza datos malos', () => {
  const lejos = sumarDiasHabiles('2027-12-20', 10);
  assert.equal(lejos.fueraDeCobertura, true);
  assert.ok(lejos.explicacion.includes('solo se saltan los fines de semana'));
  assert.equal(sumarDiasHabiles('2027-03-01', 3).fueraDeCobertura, false);
  assert.throws(() => sumarDiasHabiles('2027-02-30', 3));
  assert.throws(() => sumarDiasHabiles('2027-03-01', 0));
  assert.throws(() => sumarDiasHabiles('2027-03-01', 2.5));
  assert.equal(esFecha('2028-02-29'), true);
  assert.equal(esFecha('2027-02-29'), false);
  assert.equal(fechaLarga('2027-01-04'), 'lunes 4 de enero de 2027');
  assert.equal(hoyEn(Z, new Date('2026-12-17T03:30:00Z')), '2026-12-16', 'a las 23:30 en Bolivia sigue siendo el 16');
  assert.ok(FERIADOS.every((f) => esFecha(f.fecha)));
});

const REDES = { id: 'm-redes', nombre: 'Redes II', color: '#2563eb' };
const TALLER = { id: 'm-taller', nombre: 'Taller; SI', color: '#7c3aed' };
const h = (iso: string) => new Date(iso);
const semana = semanaDe('2026-12-17', Z);
const BLOQUES: BloqueHoras[] = [
  { inicio: h('2026-12-15T22:00:00Z'), fin: h('2026-12-16T00:00:00Z'), tarea: 'Práctica OSPF', materia: REDES },   // 2 h, ya pasó
  { inicio: h('2026-12-18T20:00:00Z'), fin: h('2026-12-18T21:30:00Z'), tarea: 'Práctica NAT', materia: REDES },    // 1,5 h, viene
  { inicio: h('2026-12-14T03:00:00Z'), fin: h('2026-12-14T05:00:00Z'), tarea: 'Informe "final"', materia: TALLER }, // empieza el domingo anterior: cuenta 1 h
  { inicio: h('2026-12-17T14:00:00Z'), fin: h('2026-12-17T15:00:00Z'), tarea: 'Trámite', materia: null },          // 1 h; a medias a las 14:30
];

prueba('Horas: semana de lunes a domingo en la zona del usuario', () => {
  assert.equal(semana.lunes, '2026-12-14');
  assert.equal(semana.domingo, '2026-12-20');
  assert.equal(semana.inicio.toISOString(), '2026-12-14T04:00:00.000Z');
  assert.equal(semana.fin.toISOString(), '2026-12-21T04:00:00.000Z');
});

prueba('Horas: suma por materia, recorta al borde de la semana y separa lo hecho de lo planificado', () => {
  const r = resumirHoras(BLOQUES, semana, h('2026-12-17T14:30:00Z'));
  assert.deepEqual(r.total, { hechas: 3.5, planificadas: 5.5 });
  assert.deepEqual(r.porMateria.map((f) => [f.nombre, f.hechas, f.planificadas]), [
    ['Redes II', 2, 3.5], ['Taller; SI', 1, 1], [null, 0.5, 1],
  ]);
  assert.equal(r.porMateria[0].color, '#2563eb');
});

prueba('Horas CSV: para Excel en español (BOM, ";", coma decimal), palabras del modo y comillas escapadas', () => {
  const csv = horasACsv(BLOQUES, semana, h('2026-12-17T14:30:00Z'), Z, { materia: 'Proyecto', tarea: 'Pendiente' });
  assert.ok(csv.startsWith('\uFEFFFecha;Desde;Hasta;Proyecto;Pendiente;Horas;Estado\r\n'));
  const filas = csv.slice(1).trim().split('\r\n');
  assert.equal(filas.length, 5);
  assert.equal(filas[1], '2026-12-14;00:00;01:00;"Taller; SI";"Informe ""final""";1;Hecho');
  assert.equal(filas[2], '2026-12-15;18:00;20:00;Redes II;Práctica OSPF;2;Hecho');
  assert.equal(filas[3], '2026-12-17;10:00;11:00;Sin asignar;Trámite;1;Planificado');
  assert.equal(filas[4], '2026-12-18;16:00;17:30;Redes II;Práctica NAT;1,5;Planificado');
});

// ───────────── Foto de perfil y correo (D31) ─────────────

prueba('Foto: el tipo sale de los primeros bytes; máximo 2 MB', () => {
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]);
  const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
  const gif = new TextEncoder().encode('GIF89a......');
  assert.equal(tipoPorFirma(jpg)?.ext, 'jpg');
  assert.equal(tipoPorFirma(png)?.ext, 'png');
  assert.equal(tipoPorFirma(webp)?.mime, 'image/webp');
  assert.equal(tipoPorFirma(gif), null);
  assert.equal(validarFoto(new Uint8Array()).ok, false);
  const grande = new Uint8Array(2 * 1024 * 1024 + 1);
  grande.set([0xff, 0xd8, 0xff]);
  const r = validarFoto(grande);
  assert.ok(!r.ok && r.error.includes('2 MB'));
  assert.ok(validarFoto(jpg).ok);
});

prueba('Foto: solo se borra un archivo de la carpeta del mismo usuario', () => {
  const base = 'https://abc.supabase.co/storage/v1/object/public/avatares/';
  assert.equal(rutaDeUrl(`${base}u1/1734400000000.webp`, 'u1'), 'u1/1734400000000.webp');
  assert.equal(rutaDeUrl(`${base}u2/1734400000000.webp`, 'u1'), null);
  assert.equal(rutaDeUrl(`${base}u1/../u2/x.webp`, 'u1'), null);
  assert.equal(rutaDeUrl('https://otro.com/foto.jpg', 'u1'), null);
  assert.equal(rutaDeUrl(null, 'u1'), null);
  assert.ok(errorDeStorage('Bucket not found').includes('avatares'));
  assert.ok(errorDeStorage('new row violates row-level security policy').includes('permisos'));
});

prueba('Correo: mensajes de Supabase en español; enlace vencido no se confunde con correo mal escrito', () => {
  assert.equal(mensajeAuth({ code: 'invalid_credentials', message: 'Invalid login credentials' }), 'Correo o contraseña incorrectos.');
  assert.ok(mensajeAuth({ message: 'Email not confirmed' }).startsWith('Confirma tu correo'));
  assert.ok(mensajeAuth({ code: 'otp_expired', message: 'Email link is invalid or has expired' }).startsWith('El enlace venció'));
  assert.ok(mensajeAuth({ message: 'Email link is invalid or has expired' }).startsWith('El enlace venció'));
  assert.equal(mensajeAuth({ message: 'Email address "x@y" is invalid' }), 'Revisa que el correo esté bien escrito.');
  assert.equal(mensajeAuth({ message: 'For security purposes, you can only request this after 42 seconds.' }), 'Espera un minuto antes de pedir otro correo.');
  assert.ok(mensajeAuth({ message: 'Email address not authorized' }).startsWith('No pudimos enviar'));
  assert.equal(mensajeAuth({ message: 'algo raro' }), 'Algo salió mal. Intenta de nuevo.');
  assert.equal(tipoConfirmacion('email'), 'email');
  assert.equal(tipoConfirmacion('recovery'), null);
  assert.equal(tipoConfirmacion(null), null);
  assert.equal(esCorreo('pruebadocente@gmail.com'), true);
  assert.equal(esCorreo('sin-arroba'), false);
});

console.log(fallas ? `\n${fallas} de ${total} prueba(s) fallaron` : `\nTodas las pruebas pasaron (${total})`);
process.exit(fallas ? 1 : 0);
