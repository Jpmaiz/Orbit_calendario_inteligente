# Orbit · Decisiones de arquitectura

Cada decisión en pocas líneas: **qué** se decidió, **por qué** y **qué se descartó**.

---

### D1. La IA percibe, el sistema decide
**Qué:** la IA solo describe lo que dijo el usuario o lo que ve en una imagen. Fechas, materias, duplicados,
choques y prioridades los calcula código determinista.
**Por qué:** un LLM describe bien pero calcula mal (suma días, confunde columnas). El código siempre da el mismo
resultado y se puede probar.
**Descartado:** que la IA devuelva la fecha final o decida si algo es duplicado.

### D2. Borrador antes de guardar
**Qué:** toda captura con IA produce un **borrador** que el usuario revisa y confirma. Nada se guarda antes.
**Por qué:** la IA puede equivocarse; el usuario siempre tiene la última palabra. Además, cada corrección del
usuario queda registrada (`fueCorregida`) y sirve para medir la precisión.
**Descartado:** guardar directo lo que dice la IA.

### D3. Nada bloquea el guardado
**Qué:** lo que falta o es dudoso se marca (faltantes, supuestos, avisos), pero no impide guardar.
"Hora por definir" es un estado válido.
**Por qué:** un estudiante anota rápido; obligarlo a completar todo hace que deje de usar la app.

### D4. Horarios: dos lecturas independientes + árbitro
**Qué:** la grilla se lee fila por fila y, aparte, columna por columna; se comparan casilla por casilla y solo
las diferencias se vuelven a consultar.
**Por qué:** en una foto chueca, la v1 corría clases de columna. Es la técnica de doble digitación.
Detalle y mediciones en `docs/PROMPTS.md`.
**Costo:** 2 llamadas (3 si hay diferencias), ~9 s. Un horario se carga una vez por semestre.

### D5. El PDF se convierte en el navegador
**Qué:** el navegador convierte cada página en JPEG con pdf.js y extrae su texto; el servidor solo recibe imágenes.
**Por qué:** un solo camino en el backend; el PDF (con datos personales) no viaja ni se guarda.
La imagen da la estructura de la grilla y el texto confirma siglas y aulas.

### D6. Privacidad
**Qué:** las imágenes no se guardan; el prompt ignora carnet, registro y teléfonos; en la base solo queda lo
extraído. Cada usuario ve solo lo suyo: `usuarioId` sale de la sesión (nunca del front) y Supabase tiene RLS.

### D7. Confirmación idempotente
**Qué:** cada `interpretacionId` se confirma una sola vez (reserva atómica `pendiente → aplicada` dentro de una
transacción). Un reintento devuelve el mismo resultado con `repetido: true`.
**Por qué:** doble clic, red móvil inestable o respuesta perdida no deben duplicar clases ni tareas.

### D8. Motor de prioridad por holgura (Least Slack Time)
**Qué:** `holgura = días que faltan − días de trabajo necesarios`, contando también lo que vence antes
(criterio de demanda de EDF). Urgencia `75 · 0.5^(holgura/3)` + importancia (alta 25, media 15, baja 5).
Horas con colchón por la falacia de planificación (×1.25 a ×1.75 según dificultad).
**Por qué:** un proyecto grande que vence en dos semanas puede ser más urgente que una lectura de pasado mañana.
Es explicable paso a paso (cada tarea trae su desglose).
**Descartado:** ordenar solo por fecha límite, o que la IA "decida" la prioridad.

### D9. Duplicados: el sistema compara y pregunta
**Qué:** similitud de Jaccard sobre palabras normalizadas (sin tildes ni palabras vacías, "II" = "2"),
con reglas que separan cosas distintas (más de 24 h de diferencia, otra materia, otro número).
Similitud 1 → seguro; ≥ 0.5 → probable. Nunca descarta solo: pregunta.

### D10. Materias: código → alias → nombre → crear
**Qué:** la materia se propone por código exacto, luego por alias aprendido (si el usuario corrigió "BD" →
"Base de Datos II", la próxima vez lo hace solo), luego por nombre; si no existe, se propone crearla.
Solo es "segura" si hay una única candidata.

### D11. Fechas por código, en la zona del usuario
**Qué:** días ISO (1 = lunes) y zona `America/La_Paz`. "Mañana" se cuenta desde el día en que se dijo
(en una captura, desde la fecha del mensaje). Un afiche sin año toma la próxima fecha que caiga así.
Un evento "8 pm – 12 am" termina al día siguiente.

### D12. Semestre (periodo académico)
**Qué:** las clases tienen vigencia (inicio y fin del semestre). Dos semestres no pueden cruzarse. Si el horario
del SIAAN trae el semestre impreso, al confirmar se crea solo.

### D13. Proveedor de IA intercambiable
**Qué:** interfaz `AdaptadorIA`; DeepSeek por defecto y Gemini de respaldo (`IA_PROVEEDOR` en `.env`).
**Por qué:** Gemini estaba bloqueado por región; cambiar de proveedor no debe tocar la lógica.

### D14. Soft delete
**Qué:** borrar = marcar `eliminadoEn`. Permite deshacer y conserva el historial para métricas.

### D15. Estimación: la IA califica, el sistema calcula
**Qué:** la IA califica cada tarea con una rúbrica (escala, temas y su amplitud, cantidades, nivel cognitivo,
componentes, formato, claridad, peso académico) y cita la frase que respalda cada factor alto. Las horas, la
dificultad y la importancia las calcula `src/lib/estimacion/rubrica.ts` con reglas fijas.
**Por qué:** el mismo texto da siempre el mismo resultado, cada número tiene un "¿por qué?" y la IA no puede
inflar las horas: no las da. Un factor alto sin evidencia baja a su valor medio. Más temas suman cada vez
menos tiempo y el rango del tipo es un techo. Las tasas son parámetros iniciales que se calibrarán con las horas
reales que reporten los usuarios.

### D16. La estimación se calcula en el servidor al confirmar
**Qué:** el front manda el `indice` de cada ítem del borrador; `confirmar` recupera lo que leyó la IA y calcula
con el tipo final que dejó el usuario. Las horas nunca llegan del front. La tarea guarda `estimacion` (con sus
razones) y `horasDelUsuario` (si el usuario las fija, mandan).

### D17. "Vence con" y preparación de eventos
**Qué:** una entrega "al ingresar al examen" queda vinculada a ese examen (`venceConId`); si el examen cambia de
fecha, la entrega se mueve con él. Un evento con algo que estudiar ("cirugía: semiología de apéndice y nudos")
genera una tarea "Preparación: …" que vence al empezar el evento. El evento en sí es asistencia: 0 h.

### D18. Al usuario solo se le muestran las horas
**Qué:** el borrador expone `estimado = { horas, carga }`. La dificultad, las razones y los supuestos de la estimación
se quedan en el backend (`Tarea.estimacion`, motor de prioridad). `carga` (ligera, media, pesada) sirve solo para color.
**Por qué:** al estudiante le interesa cuánto tiempo necesita, no un puntaje de dificultad ni la explicación del cálculo.

### D19. Planificador determinista de bloques de estudio
**Qué:** `src/lib/plan/` reparte las horas de una actividad en los huecos libres (franja 07:00–22:30 menos clases,
eventos y otros bloques, con 15 min de margen). Bloques de 60 min (50 + 10 de pausa), máximo 2 h de la materia y 4 h de
estudio por día; un examen va en al menos 3 días, con repaso corto el día anterior y nada el mismo día; los días se eligen
repartidos y los más cercanos a la fecha reciben más. Si no alcanza, se arma lo que cabe y se dice cuánto falta.
**Por qué:** estudio espaciado (Cepeda et al., 2006) y pausas fijas (Biwer et al., 2023); la IA no decide horarios.
**Datos:** los bloques aceptados se guardan en `sugerencias` (motivo estudio/repaso, estado aceptada/cumplida/omitida);
el plan propuesto no se guarda hasta "Guardar plan". La capacidad diaria del motor de prioridad sale de los huecos reales.
**Pendiente:** franja preferida del usuario (Fase 3 la aprende de los bloques que mueve); replanificar todo de una vez.

### D20. Aprender sin pedirle nada al usuario
**Qué:** Orbit no pide marcar tareas ni bloques. Al pasar la fecha (+1 h) la actividad se da por hecha (`cerradaSolaEn`;
si el usuario la reabre, no se vuelve a cerrar). Aprende de lo que el usuario ya hace: el total con que guarda un plan
(si se aleja 30 min o más de lo estimado), los bloques que pone o saca respecto de la propuesta (franja preferida) y las
horas que cambia a mano. Una pregunta como máximo por semana, solo de actividades de 4 h o más; ignorarla no cuenta.
**Cálculo:** `src/lib/estimacion/personal.ts`. Razón real ÷ estimada en escala logarítmica, lo reciente pesa más (media vida
120 días), mezcla n ÷ (n + 3) por niveles (esta materia y tipo → este tipo → otros tipos), factor entre ×0,5 y ×2. Las señales
implícitas pesan 0,5; la respuesta y la edición, 1. El factor se aplica en silencio: el usuario solo ve las horas.
**Por qué:** marcar cosas cansa y la app deja de usarse; el silencio cuenta como "todo bien".
**Ajustes (8/11):** sin hora definida, la tarea se cierra al terminar su día (la hora guardada es interna); reabrir una tarea,
cerrada sola o a mano, impide que se vuelva a cerrar sola hasta que cambie su fecha. Borrar las horas vuelve a la estimación.

### D22. Sugerencia limpia, edición libre (10/11)
**Qué:** la sugerencia de Orbit usa solo bloques de 1 h o más que empiezan en :00 o :30, con 15 min de margen alrededor de
clases y eventos (el repaso previo al examen pasa a 1 h). A mano el usuario puede usar cuartos de hora y bloques desde 30 min,
sin margen; el back rechaza solo lo imposible (pasado, después de la fecha, encima de otra cosa). Cada bloque guarda su `origen`.
**Por qué:** una propuesta fácil de leer y aceptar de un toque; el control fino es del usuario. El origen permite que la Fase 3
aprenda qué cambia de la sugerencia sin pedirle nada.

### D21. Razones a pedido y notas por categoría (10/11)
**Qué:** cambia D18 en un punto: el borrador trae `estimado.razones` (máx. 3 frases de ≤ 60 caracteres, sin números de la rúbrica
ni factor personal), que el front muestra **solo si el usuario toca el chip de horas**. Lo que la IA saca del mensaje (temas,
cosas que llevar, bibliografía, duración, otros detalles) llega como lista `notas` por categoría y se guarda en `Tarea.notas` y
`Evento.notas` (JSON), ya no pegado en la descripción. Lo que el usuario agrega con "Añade algo más" lo reparte la IA
(`POST /api/ia/notas`) en las mismas categorías; si falla o tarda más de 6 s, queda como "otros". Nada se guarda sin confirmar.
**Por qué:** el usuario pidió entender el número cuando le interesa, sin ensuciar la tarjeta; las notas en grupos se leen y se
quitan una por una. La IA percibe (reparte), el sistema valida (categorías fijas, sin repetidas) y el usuario confirma.

### D23. Energía por momento del día, sin texto libre (23/11)
**Qué:** "Mi ritmo" guarda la energía del usuario en cuatro momentos (mañana, mediodía, tarde, noche: alta, normal o baja), que
se marca con dos preguntas de botones y un toque por momento. El planificador pone cada tipo de estudio en su momento: el profundo
(nivel cognitivo 3–4 o proyecto) donde hay energía alta y nunca donde es baja salvo que no quede otro hueco; el repaso al final del
día. Aprende de lo que el usuario mueve: otra hora del mismo día vota (+1 / −1), otro día no vota, agregar +1, borrar sin reemplazo
−0,5; si el usuario no eligió ningún momento alto, ~3 movimientos y 2 de ventaja lo marcan como "aprendido"; si eligió otro, con ~5
se le pregunta una vez (60 días sin repetir). "¿Cómo estás hoy?" (opcional) propone aliviar el día (cansado) o adelantar un bloque
(con energía); nada se mueve sin confirmar y ese día no cuenta para aprender. Tres "cansado" el mismo día de la semana en 8 semanas
sugieren poner menos estudio ese día (la mitad del tope).
**Se retira** "Cuéntale a Orbit tu semana" (`POST /api/perfil/ritmo/interpretar`): los compromisos van al horario como clase fija.
**Por qué:** el texto libre deja entrar respuestas vagas o exageradas, obliga a la IA a interpretarlas y hace que dos respuestas
iguales no signifiquen lo mismo; con opciones, cada respuesta cuesta un toque y vale lo mismo para todos. El efecto de sincronía
existe pero no en todos (29 de 64 estudios en adultos de 18 a 45 años; Chauhan et al., 2025): por eso es una preferencia que se
aprende, no una regla. Dormir entre sesiones mejora la retención (Mazza et al., 2016): por eso el repaso va al final del día.
**Código:** `src/lib/usuarios/ritmo.ts`, `src/lib/aprendizaje/energia.ts`, `src/lib/plan/planificador.ts`, `src/lib/plan/animo.ts`;
pruebas en `scripts/probar-energia.ts`.

### D24. PWA con Serwist (24/11)
**Qué:** Orbit se instala como app (manifiesto en `src/app/manifest.ts`, íconos en `public/icons/`) y funciona sin conexión con un
service worker de Serwist para Turbopack (`src/app/sw.ts`, servido en `/serwist/sw.js`). Estrategia: primero la red; sin conexión, lo
último guardado de páginas y GET de `/api`; si nunca se abrió, `/~offline`. Nunca se guardan Supabase ni la IA, y los cambios
necesitan internet. Al llegar a `/login` o `/registro` se borran las cachés con datos del usuario. El middleware deja pasar el service
worker, el manifiesto, los íconos y `/~offline`. `sw.ts` queda fuera del tsconfig principal (usa los tipos de webworker).
**Por qué:** los estudiantes usan Orbit desde el celular y con conexión irregular; ver el día sin internet y abrir Orbit como una app
reduce fricción. Primero la red para no mostrar datos viejos cuando hay conexión.
**Despliegue:** `vercel.json` fija la región `gru1` (São Paulo, junto a la base); el build corre `prisma generate`.
**Siguiente:** notificaciones push (VAPID + `web-push` + Vercel Cron), que requieren el despliegue con HTTPS.

### D25. Avisos push: pocos y útiles (24/11)
**Qué:** dos avisos, cada uno con su interruptor: antes de cada bloque de estudio guardado (entre 2 y 20 min antes) y a las 20:00, solo
si algo vence mañana (si no vence nada, silencio). Se envían con web-push y claves VAPID a cada dispositivo donde el usuario los activó
(`suscripciones_push`, con RLS para que la API pública de Supabase no la lea). Cada aviso queda en `recordatorios` con una clave única
("bloque:<id>", "manana:<fecha>"): nunca llega dos veces. Las suscripciones vencidas (404/410) se borran solas.
**Cuándo corre:** Supabase Cron (pg_cron + pg_net) llama a `POST /api/avisos/enviar` cada 5 min con un secreto. Vercel Hobby solo permite
cron una vez al día, que no alcanza para avisar antes de un bloque. Además, la llamada frecuente mantiene activa la base (no se pausa).
**Por qué:** los avisos son lo que hace volver a una app del celular, pero muchos cansan y se apagan. El permiso se pide solo cuando el
usuario toca el interruptor. Nada de texto libre: interruptores.
**Código:** `src/lib/avisos/`, `src/app/api/avisos/`, `src/lib/pwa/avisos.ts` y el service worker (`src/app/sw.ts`); pruebas en
`scripts/probar-avisos.ts`.

### D26. Exportar a Google Calendar, iPhone y Outlook con un enlace .ics (01/12)
**Qué:** cada usuario puede crear un enlace privado (`/api/calendario/<token>.ics`, token aleatorio de 32 letras) al que se suscribe
una vez desde Google Calendar, el iPhone u Outlook. Incluye clases (semanales, en hora local, hasta fin de semestre), exámenes,
entregas, eventos y bloques de estudio, cada grupo con su interruptor. "Cambiar enlace" anula el anterior. También hay descarga suelta.
**Por qué así:** el `.ics` funciona con todos los calendarios sin pedir permisos de Google (la API de Google exige verificación de la
app para permisos sensibles). La suscripción se actualiza sola; Google decide cada cuánto (hasta un día).
**Reglas:** sin alarmas (Orbit ya avisa, D25); un UID estable por cosa (`tarea-<id>@orbit-calendario`) para que el calendario
actualice en vez de duplicar; lo que vino de otro calendario (origen `ics`/`google`) no se exporta, y al importar se descartará todo UID
con `@orbit-calendario` (evita el bucle Google ↔ Orbit). Exámenes sin duración: 1 h; sin hora definida: todo el día.
**Código:** `src/lib/calendario/` (ics.ts sin dependencias, exportar.ts puro, cargar.ts con la base) y `src/app/api/calendario/`;
pruebas en `scripts/probar-calendario.ts`, validadas además con un lector .ics independiente (ical.js).

### D27. Importar calendarios .ics sin duplicar nada (01/12)
**Qué:** el usuario trae a Orbit un `.ics`, el `.zip` de Google o un enlace (Moodle, Google, iCloud). Se lee con `ical.js` (zonas de
Google, Outlook y Moodle; repeticiones con excepciones) y el SISTEMA decide con reglas: semanal → clase fija (las copiadas a mano 3+
semanas se juntan); "examen/parcial/entrega/vence/due" → actividad; lo demás → evento. Se descarta lo pasado, lo que está a más de 4
meses, lo cancelado, lo diario, los "se abre" de Moodle y todo UID `@orbit-calendario` (lo que Orbit exportó, D26).
**IA solo para lo dudoso:** una llamada con títulos y categorías (sin descripciones ni lugares) para saber si algo es de la universidad,
si un evento sin pistas se rinde o se asiste, y a qué materia del usuario corresponde una abreviatura. Se valida todo lo que devuelve; si
falla, se sigue con reglas. Antes de la IA, el sistema ya reconoce abreviaturas ("Ing Datos", "IO II") y una clase a la misma hora que otra.
**Sin duplicados (lo decide el sistema):** UID guardado en tareas, eventos y clases (`uid_externo`) → reimportar reconoce "ya está",
"cambió" o "lo borraste"; misma clase, tarea o evento creado de otra forma → "ya está" (y se le pone el UID para la próxima); parecido →
"¿es la misma?"; misma materia y día con otra hora → "¿actualizo tu horario?"; repetido dentro del archivo → se omite. Materias por
código, alias, nombre o categoría de Moodle: nunca se crea dos veces la misma, y lo que el usuario corrige se aprende como alias.
**Confirmar y deshacer:** el front manda solo decisiones (qué incluir, materia, tipo, "es la misma"); fechas y UIDs salen de lo guardado al
leer. Transacción idempotente. "Deshacer" (7 días) borra lo creado y devuelve lo cambiado.
**Por qué:** importar es donde una app de calendario se llena de basura duplicada; aquí cada caso tiene una regla que se puede probar y
defender, y el usuario confirma antes de que entre nada.
**Código:** `src/lib/importar/` y `src/app/api/importar/`; pruebas en `scripts/probar-importar.ts` con .ics reales de Google, Moodle y
Outlook (`scripts/datos-importar/`).

### D28. Detalles de una clase: notas, "no hay clase" y ubicación (01/12)
**Qué:** tocar una clase abre sus detalles en dos niveles. **Todas las clases** (EventoFijo.notas y ubicacion): docente, temas del
curso, qué llevar siempre. **Solo ese día** (tabla `sesiones_clase`, una fila por clase y fecha, solo si tiene algo): notas del día,
otra aula, o "no hay clase". Una sesión vacía no se guarda.
**"No hay clase" sirve para algo:** el plan de estudio cuenta ese rato como libre (`ocupacionesDeClases` lo salta) y el calendario
exportado lo quita con EXDATE, así Google y el iPhone tampoco muestran la clase ese día.
**Ubicación:** texto opcional. Si es un lugar (no un código de aula), se ofrece "Ver en el mapa" con un enlace de búsqueda de Google
Maps: funciona en el celular y en la PC sin clave de API ni costo.
**Por qué:** la clase es lo que más se repite en el día de un estudiante, y lo que cambia (el tema, lo que hay que llevar, que se
suspenda) es justo lo que se olvida. Las notas usan el mismo formato y la misma IA de categorías que las actividades.
**Código:** `src/lib/clases/sesion.ts` (puro), `src/app/api/eventos/[id]/sesion/route.ts`; pruebas en `scripts/probar-sesiones.ts`.

### D29. Preguntas iniciales al crear la cuenta (17/12)
**Qué:** al entrar por primera vez, hasta 8 preguntas con botones (`src/lib/usuarios/inicio.ts`): a qué se dedica, área de trabajo,
cuándo rinde mejor y cuándo le cuesta, entre qué horas avanza, tope de horas por día, días de descanso y qué le cuesta al organizarse.
**Regla:** cada respuesta cambia algo real o no se pregunta. Van a "Mi ritmo" (energía, horario, tope, días libres), a los avisos
(lo que vence mañana, 15 min antes de cada bloque), al modo recomendado (D30) y al primer paso sugerido. Solo la primera es obligatoria;
lo que se salta conserva lo que había. Sin texto libre (D23). Devuelve "Entendí esto" ya redactado para que el usuario vea el efecto.
**Cuentas existentes:** la migración marca `inicio_listo = true` a quien ya tiene materias, clases o actividades (no se le pisa su ritmo).
**Código:** `src/app/api/perfil/inicio/route.ts`; pruebas en `scripts/probar-inicio.ts`.

### D30. Orbit para profesionales (17/12)
**Qué:** la misma app con `usuarios.modo = 'profesional'`. Cambia el vocabulario (Materia → Proyecto, Tarea → Pendiente, Examen →
Fecha importante, Clase → Compromiso fijo; `src/lib/usuarios/modo.ts`) y muestra funciones de más. Los datos no cambian: se puede
volver atrás. Revisión de palabras (docs/vocabulario-profesional.md): como Materia pasa a "Proyecto", el tipo de actividad "proyecto"
se llama "Trabajo largo" (no hay dos "Proyecto"); "Plazo" no sirve para Examen porque tiene hora y duración (es una cita).
**Funciones nuevas:** (1) plazos en días hábiles (`src/lib/plazos/`): cuenta desde el día siguiente, salta sábados, domingos y feriados
de Bolivia (Cochabamba opcional), y avisa si pasa la última fecha con feriados cargados; (2) horas de la semana por materia o proyecto
(`src/lib/plan/horas.ts`), sumando los bloques del plan, con CSV para Excel en español.
**Por qué:** es el primer paso del plan a futuro (abogados): reutiliza calendario, plan, importar y avisos, y agrega solo lo que un
profesional necesita para su tiempo y sus plazos. La recomendación sale de las preguntas iniciales.

### D31. Foto de perfil y confirmación de correo (17/12)
**Foto:** Supabase Storage, bucket público `avatares`, una carpeta por usuario (`<id>/<fecha>.<ext>`); las políticas solo dejan escribir
en la propia y la subida se hace con la sesión del usuario (sin clave de servicio). El tipo se decide por los primeros bytes; máx. 2 MB;
ruta nueva en cada cambio (sin caché vieja) y la anterior se borra.
**Correo:** plantilla con `token_hash` → `/api/auth/confirmar` (`verifyOtp`): funciona aunque el correo se abra en otro dispositivo,
a diferencia del enlace con `code` (PKCE), que solo sirve en el mismo navegador. `POST /api/auth/reenviar` responde igual exista o no
la cuenta. Errores de Supabase traducidos (`src/lib/usuarios/auth.ts`). Requiere SMTP propio: el de Supabase solo envía 2 correos por
hora y solo a miembros del equipo.
**Fuera de esta entrega:** verificación en dos pasos (TOTP de Supabase), para no arriesgar el inicio de sesión de la demo.

### D32. "Tu semana": resumen con sugerencias, dentro de la app (17/12)
**Qué:** de hoy al domingo (el domingo, la semana que viene): qué vence, cuántas horas faltan planificar, cuánto tiempo libre real queda
(huecos sin clases, eventos ni bloques, recortados al tope de "Mi ritmo" menos lo ya planificado) y las horas de la semana pasada.
**Sugerencias por reglas, sin IA** (`src/lib/resumen/semana.ts`), hasta 4 y cada una con su acción: planificar lo que vence sin plan
o con plan incompleto; avisar si el tiempo no alcanza o va justo; adelantar lo grande si la semana que viene es pesada; usar el día
más libre; subir el horario si no hay; agregar si no hay nada. Cada sugerencia se puede explicar con números.
**Dónde:** en la app (arriba de "Semana"; en "Tu día" el lunes y el domingo), no como aviso push: se lee cuando el usuario organiza.
**Código:** `src/lib/resumen/`, `src/app/api/resumen/semana/route.ts`; pruebas en `scripts/probar-resumen.ts`.

