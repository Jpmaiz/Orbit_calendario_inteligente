# Orbit — Contexto del backend para el front (v2.20 · 17/12/2026)

> **Para la IA que lee este archivo:** eres el asistente de la compañera que construye el **frontend** de Orbit. El backend lo hace Juan Pablo (rama `jp`). Este documento es tu fuente de verdad sobre qué endpoints existen, qué devuelven y cómo deben usarse en las pantallas.
>
> **Antes de escribir código, haz el Paso 0**: pregúntale qué tiene hecho y llena la sección "Estado del front". No asumas nada que no te haya mostrado. Si algo de este documento no coincide con el código que ella te muestra, **díselo** en vez de adivinar: el backend puede haber cambiado.

---

## Índice

★ [Novedades de la v2.20 (17/12) — preguntas iniciales, Orbit para profesionales, foto, confirmar correo y "Tu semana"](#novedades-220)
★ [Novedades de la v2.19 (01/12) — detalles de una clase: notas, "no hay clase" y ubicación](#novedades-219)
★ [Novedades de la v2.18 (01/12) — traer otro calendario a Orbit (.ics, .zip, Moodle)](#novedades-218)
★ [Novedades de la v2.17 (01/12) — ver Orbit en Google Calendar, iPhone y Outlook](#novedades-217)
★ [Novedades de la v2.16 (24/11) — avisos (notificaciones push)](#novedades-216)
★ [Novedades de la v2.15 (24/11) — PWA: se instala y funciona sin conexión](#novedades-215)
★ [Novedades de la v2.14 (23/11) — energía por momento del día, sin texto libre](#novedades-214)
★ [Novedades de la v2.13 (18/11) — perfil: mi ritmo, lo aprendido, semestre](#novedades-213)
★ [Novedades de la v2.12 (18/11) — calendario: plan, duración de exámenes, ventana](#novedades-212)
★ [Novedades de la v2.11 (17/11) — apodo en el perfil](#novedades-211)
★ [Novedades de la v2.10 (10/11) — Planificar estudio: sugerencia, guardar, origen](#novedades-210)
★ [Novedades de la v2.9 (10/11) — tarjeta de tarea en Tu día: estimado, horas libres](#novedades-29)
★ [Novedades de la v2.8 (10/11) — tarjeta del borrador: razones, notas, tipo seguro, origen](#novedades-28)
★ [Novedades de la v2.7 (08/11) — correcciones pedidas en el informe del front](#novedades-27)
★ [Guía de experiencia de usuario — Fases 1 a 3 (leer antes de diseñar)](#guia-ux)
★ [Novedades de la v2.6 (08/11) — Orbit aprende sin pedir nada](#novedades-26)
★ [Novedades de la v2.5 (08/11) — plan de estudio](#novedades-25)
★ [Novedades de la v2.4 (08/11) — horas, dificultad y "vence con"](#novedades-24)
★ [Novedades de la v2.3 (29/10) — captura por foto y PDF](#novedades-23)
★ [Novedades de la v2.2 (28/10) — leer primero si ya integraste la v2.1](#novedades)
0. [Paso 0 — Pregunta qué hay hecho](#paso-0)
1. [Qué cambió desde la v1](#cambios)
2. [Principios del sistema (no romperlos)](#principios)
3. [Preparar el entorno](#entorno)
4. [Modelo de datos que ve el front](#modelo)
5. [Endpoints](#endpoints)
6. [Pantalla del borrador (la más importante de esta versión)](#borrador)
7. [De borrador a confirmación: cómo armar el body](#armar)
8. [Otras pantallas](#otras)
9. [Lo que todavía NO existe](#pendiente)
10. [Ejemplo completo de punta a punta](#ejemplo)

---

<a id="novedades-220"></a>
## ★ Novedades de la v2.20 (17/12/2026) — Preguntas iniciales, Orbit para profesionales, foto y correo

Decisiones D29 a D32. **Migración:** `20261217000000_inicio_perfil`. Sin paquetes nuevos.
**En Supabase** (lo hace la compañera, ver `claude/para-companera-2026-12-16-config-back.md`): bucket `avatares`, SMTP propio y
plantilla del correo con `token_hash`.

### 1. Preguntas iniciales (D29)
- **Cuándo:** `GET /api/perfil` trae `inicioListo`. Si es `false`, antes de `/dia` se muestran las preguntas. Las cuentas que ya
  tenían materias, clases o actividades vienen con `true` (no las ven). La cuenta de prueba del docente sí las ve: es lo esperado.
- `GET /api/perfil/inicio` → `{ inicioListo, preguntas, respuestas }`. Cada pregunta: `{ id, texto, ayuda, tipo, opciones,
  obligatoria, soloSi, porDefecto }`. **Dibújalas tal cual, una por pantalla**, con barra de progreso:
  - `tipo`: `una` (botones, elige uno) · `varias` (botones, varios) · `rango_horas` (dos selectores de hora: `desde`, `hasta`) ·
    `dias` (chips L M X J V S D con `opciones[].corto`).
  - `soloSi: ["trabajo","ambos"]` = mostrarla solo si `dedicacion` es una de esas.
  - Solo `dedicacion` es obligatoria. Las demás tienen **"Saltar"** (texto): una pregunta saltada no se manda.
  - **"Omitir todo"** (texto, arriba) → `PUT /api/perfil/inicio { omitir: true }`.
- Al final: `PUT /api/perfil/inicio { respuestas: { dedicacion, area?, rindeMejor?, cuestaMas?, desde?, hasta?, horasDia?,
  diasLibres?, dificultades? } }` → `{ recomendacion: { modo, titulo, motivo, incluye[] }, resumen[], sugerirAvisos, primerPaso,
  otrosPasos[], modo, vocabulario, funciones }`. 400 = `error` tal cual, sin rojo.
- **Pantalla final** (en este orden):
  1. "Entendí esto": `resumen[]`, una línea por frase (ya vienen redactadas: no recortar).
  2. Tarjeta de recomendación: `titulo`, `motivo` y `incluye[]` con check. Botón principal **"Empezar"** (el modo recomendado ya
     quedó guardado). Enlace de texto "Prefiero Orbit para [el otro modo]" → `PATCH /api/perfil { modo }`.
  3. Si `sugerirAvisos`: la burbuja de avisos que ya existe.
  4. `primerPaso` como acción principal y `otrosPasos` como texto. `accion`: `subir_horario` → leer horario (foto/PDF) ·
     `importar_calendario` → Perfil › Tu calendario › Traer otro calendario · `agregar` → Agregar · `agregar_compromiso` →
     agregar clase fija con `materiaId: null` (su horario de trabajo).

### 2. Orbit para profesionales (D30)
- `GET /api/perfil` trae además `modo` (`estudiante` | `profesional`), `vocabulario` y `funciones`.
- **Vocabulario:** no escribas "Materia", "Tarea", "Examen", etc. a mano: usa `vocabulario.materia`, `vocabulario.tareas`,
  `vocabulario.examen`, `vocabulario.bloque`, `vocabulario.vistaPeriodo`… En profesional: Proyecto, Pendiente,
  Fecha importante, Compromiso fijo, Bloque de enfoque, Horario de trabajo. Los datos no cambian: solo las palabras.
- **Tipos de actividad:** `vocabulario.tipos` = `{ examen, tarea, entrega, proyecto, exposicion }` con su nombre en cada modo.
  Úsalo en lugar de los mapas escritos a mano (`FormularioTarea`, `TarjetaTarea`, `PanelPlanEstudio`, `borradorCaptura`,
  `FilaImportar`). En profesional el tipo `proyecto` se llama **"Trabajo largo"**, para no tener dos campos "Proyecto".
- **Perfil:** interruptor "Orbit para profesionales" → `PATCH /api/perfil { modo }`. Se puede volver cuando quiera.
- `funciones.plazosHabiles` → en Agregar, junto a la fecha: **"Vence en [N] días hábiles"** (stepper).
  `GET /api/plazos/habiles?dias=N[&desde=AAAA-MM-DD][&departamento=cochabamba]` → `{ fecha, fechaTexto, explicacion,
  fechaLimite, feriados[], finesDeSemana, diasCorridos, fueraDeCobertura }`. Mostrar "Vence el `fechaTexto`" y debajo, en gris,
  `explicacion`. Al guardar, `fechaLimite` va tal cual en `POST /api/tareas`.
- `funciones.horasPorMateria` → tarjeta **"Tus horas de la semana"** (Perfil o Semana): `GET /api/horas[?semana=AAAA-MM-DD]` →
  `{ desde, hasta, total: { hechas, planificadas }, porMateria: [{ materiaId, nombre, color, hechas, planificadas }] }`.
  Una barra por fila con su color ("2 de 3,5 h"); `nombre: null` = "Otros". Flechas ‹ › cambian de semana con `?semana=`.
- `funciones.exportarHoras` → botón de texto **"Descargar horas (CSV)"** → abrir `/api/horas?formato=csv&semana=…` (enlace
  normal: el navegador descarga `horas-orbit-<lunes>.csv`, listo para Excel).

### 3. Foto de perfil (D31)
- `fotoUrl` viene en `GET /api/perfil`. Sin foto: círculo con las iniciales de `nombreVisible`.
- Tocar el avatar → "Cambiar foto" · "Quitar foto" (si hay).
- **Antes de subir:** recorte cuadrado y reducir a 512 px en el navegador (`canvas.toBlob(cb, 'image/webp', 0.85)`).
- `POST /api/perfil/foto` (multipart, campo `foto`; JPG, PNG o WEBP, máx. 2 MB) → `{ fotoUrl }`. `DELETE` → `{ fotoUrl: null }`.
  Errores: mostrar `error` tal cual.

### 4. Confirmar correo (D31)
- El enlace del correo va a `/api/auth/confirmar` (lo maneja el back): funciona aunque se abra en otro dispositivo, y lleva a `/dia`.
- **Login:** si la URL trae `correo` y `reenviar=1`, mostrar el enlace de texto **"Reenviar correo"** →
  `POST /api/auth/reenviar { email: correo }` → `{ mensaje }` o `{ error }` (429 = "Espera un minuto…"). Mostrar tal cual.
- **Registro:** si Supabase pide confirmar, vuelve a `/login?mensaje=…&correo=…&reenviar=1`; si no, entra directo a `/dia`.
  Los errores de login y registro ya llegan en español ("Correo o contraseña incorrectos.").

### 5. "Tu semana": resumen con sugerencias de Orbit (D32)
- Dentro de la app, no por aviso push. Funciona en los dos modos (`funciones.resumenSemana`), con sus palabras.
- `GET /api/resumen/semana` → `{ desde, hasta, titulo, destacar, frase, semanaPasada, cifras, vencen[], sugerencias[] }`.
- **Dónde:** arriba de "Semana", siempre. En "Tu día", solo si `destacar` (lunes y domingo), debajo de la cabecera.
- **Tarjeta:**
  1. `titulo` ("Tu semana", "Lo que queda de tu semana" o "Tu próxima semana") y `frase` tal cual. Debajo, en gris, `semanaPasada` (si no es null).
  2. `vencen[]` (hasta 6): `dia` · `titulo` · punto con el color de `materia`. Si `faltanHoras > 0`: "faltan ~N h" en gris.
  3. **"Orbit te sugiere"**: `sugerencias[]` (hasta 4), una por línea con `texto` tal cual y un botón de texto con `boton`.
     `accion.tipo`: `planificar` → abrir Planificar de `accion.tareaId` · `ver_semana` → vista Semana · `subir_horario` ·
     `agregar_compromiso` · `agregar` (los mismos destinos que en las preguntas iniciales).
- Sin sugerencias: no mostrar el bloque "Orbit te sugiere". Las cifras (`cifras`) son para un gráfico si quieres; no hace falta.

---

<a id="novedades-219"></a>
## ★ Novedades de la v2.19 (01/12/2026) — Detalles de una clase

Decisión D28. **Migración:** `20261201020000_detalles_clase`. Sin paquetes nuevos.

**Qué hace:** al tocar una clase (la tarjeta morada) se abren sus detalles. Hay dos niveles:
- **Solo esta clase** (ese día): notas del día ("Hoy: llevar laptop", "Tema: normalización"), otra aula solo ese día, y
  **"No hay clase"** → ese tiempo queda libre para estudiar (el plan lo usa) y desaparece del calendario exportado.
- **Todas las clases** de ese horario: notas generales (docente, temas del curso, qué llevar siempre) y la ubicación.
- **Ubicación opcional con mapa:** si es un lugar (no un código de aula como "LSIS/A1-11"), el back manda `mapa` con un enlace a
  Google Maps.
- **Lo que viene de esa materia:** hasta 3 actividades pendientes.

**Endpoints:**
- `GET /api/eventos/[id]/sesion?fecha=AAAA-MM-DD` → `{ clase: { id, titulo, diaSemana, horaInicio, horaFin, ubicacion, notas,
  materia, mapa }, fecha, sesion: { notas, ubicacion, sinClase, mapa } | null, proximas: [{ id, titulo, tipo, fechaLimite,
  horaDefinida }] }`. 400 si esa clase no hay ese día.
- `PUT /api/eventos/[id]/sesion` `{ fecha, notas?, ubicacion?, sinClase? }` (lo que no viene se conserva) → `{ sesion | null }`.
- `PATCH /api/eventos/[id]` ahora acepta `notas` (para todas las clases) además de `ubicacion`.
- `GET /api/agenda` trae `sesiones: [{ eventoFijoId, fecha, notas, ubicacion, sinClase }]` para pintar las tarjetas: "Sin clase"
  (y contar ese rato como libre), un ícono si hay notas y el aula del día si cambió.
- Las notas usan el mismo formato y la misma pantalla que en las actividades (`[{ categoria, texto }]`); "Añade algo más" →
  `POST /api/ia/notas` y se guardan con el PUT o el PATCH.

---

<a id="novedades-218"></a>
## ★ Novedades de la v2.18 (01/12/2026) — Traer otro calendario a Orbit

Decisión D27. **Migración:** `20261201010000_importar`. **Paquetes nuevos:** `ical.js` (leer .ics) y `fflate` (abrir el .zip de Google).

**Qué hace:** el usuario sube un `.ics` (o el `.zip` que exporta Google Calendar) o pega un enlace (Moodle, la "Dirección secreta en
formato iCal" de Google, un `webcal://` de iCloud). Orbit lo lee, lo cruza con lo que ya tiene y muestra una lista para revisar. Nada se
guarda hasta que el usuario confirma.
- **Horario semanal:** lo que se repite cada semana es una clase fija (o rutina: gimnasio, trabajo). Una clase copiada a mano semana a
  semana se junta en una sola.
- **Exámenes y entregas:** lo que dice "examen", "parcial", "entrega", "vence", "due"… (Moodle incluido, con su materia).
- **Eventos y personales:** lo demás. Lo personal suelto (una cena, un cumpleaños) viene **apagado**.
- **No se duplica nada:** lo que ya está (por foto, mensaje u otra importación) sale como "Ya está en Orbit"; lo parecido pregunta
  "¿Es la misma?"; si una clase cambió de hora, pregunta antes de cambiarla; lo que salió de Orbit no vuelve a entrar.
- La IA solo ayuda con lo dudoso (¿"Lab 3 BD" es de la universidad? ¿se rinde o se asiste?) y solo ve títulos.

**Endpoints:**
- `POST /api/importar/leer` — multipart con `archivo` (.ics o .zip, máx. 4 MB) **o** JSON `{ enlace }`. Tarda hasta ~15 s.
  → `{ importacionId, fuente: { tipo, nombre, calendarios }, resumen: { horario, actividades, eventos, personales, yaEstan, cambios },
  ignorados: { pasados, lejanos, deOrbit, cancelados, diarios, aperturas, excepciones }, ia, items: [...], advertencias }`.
  400 `{ error }` trae un mensaje listo para mostrar.
- Cada ítem: `{ indice, grupo: horario|actividades|eventos|personales, clase: evento_fijo|tarea|evento, titulo, tipo, tipoSeguro,
  inicio, fin, horaDefinida, duracionMin, diasSemana, hora, horaFin, vigencia, ubicacion, descripcion, materiaPropuesta,
  materiaSiEsClase, estado, detalle, choques, incluir, origen }`.
  - `estado`: `nuevo` · `ya_esta` (gris, sin interruptor) · `parecido` ("¿Es la misma?": botones **Es la misma** / **Es otra**) ·
    `actualiza` ("Cambió la fecha…") · `horario_cambio` (botones **Actualizar** / **Dejar como está**) · `borrado` (lo borró antes; apagado).
  - `detalle`: frase lista para mostrar. `incluir`: cómo viene marcado.
  - `materiaPropuesta`: igual que en el borrador (vincular / crear / ninguna). Si es `ninguna` y hay `materiaSiEsClase`, mostrar
    **"Es una materia"** (→ `{ accion: 'crear', nombre: materiaSiEsClase }`).
  - `tipoSeguro: false` → chips para elegir el tipo (examen, entrega, tarea, proyecto, exposición).
- `POST /api/importar/confirmar` — `{ importacionId, items: [{ indice, materia?, tipo?, esLaMisma? }] }`: van **solo los marcados**;
  `materia` y `tipo` solo si el usuario los cambió; `esLaMisma: false` solo si tocó "Es otra". En `horario_cambio`, marcado = actualizar.
  → 201 `{ importacionId, creados: { tareas, eventos, clases, materias }, actualizados, omitidos }`.
- `POST /api/importar/deshacer` — `{ importacionId }` → borra lo que entró y devuelve lo cambiado. Hasta 7 días.
- `GET /api/importar` — últimas 5 importaciones con `sePuedeDeshacer`.

**Para el front:** botón **"Traer de otro calendario"** en "Tu calendario" (Perfil) y, si se puede, aceptar `.ics` en el selector de
archivos de la captura. El detalle de la pantalla de revisión está en el traspaso del proyecto `claude/para-front-2026-12-01-importar.md`.

---

<a id="novedades-217"></a>
## ★ Novedades de la v2.17 (01/12/2026) — Ver Orbit en Google Calendar, iPhone y Outlook

Decisión D26. **Migración:** `20261201000000_calendario`. Sin paquetes nuevos.

**Qué hace:** el usuario se suscribe UNA vez a un enlace privado y su calendario de siempre muestra lo de Orbit, actualizado solo
(iPhone: minutos u horas; Google: hasta un día; eso lo decide Google). No es sincronización de dos vías: lo que se edita en Google
no vuelve a Orbit.
- **Clases:** se repiten cada semana hasta el fin del semestre.
- **Examen y exposición:** a su hora, con su duración. **Entrega, tarea y proyecto:** "Vence: Informe · Redes II".
- **Bloques de estudio guardados:** "Estudiar: Parcial 2 · Redes II" o "Repasar: …".
- Sin alarmas: Orbit ya avisa (D25). Lo que vino importado de otro calendario no se vuelve a exportar.

**Para el front — sección "Tu calendario" en Perfil** (sin texto libre):
- `GET /api/calendario` → `{ activo, enlaces: { url, webcal, google } | null, incluye: { clases, actividades, estudio } }`.
- Sin enlace (`activo: false`): botón **"Ver Orbit en mi calendario"** → `POST /api/calendario` (devuelve lo mismo que GET).
- Con enlace, tres botones (el del sistema del usuario primero):
  - **"Agregar a Google Calendar"** → abrir `enlaces.google` en pestaña nueva (ya trae el calendario listo para agregar).
  - **"Agregar al iPhone"** (y Mac) → `location.href = enlaces.webcal` (abre "Suscribirse" del Calendario).
  - **"Copiar enlace"** → `enlaces.url` al portapapeles (para Outlook u otros).
- Tres interruptores → `PATCH /api/calendario { clases?, actividades?, estudio? }`: "Clases", "Exámenes, entregas y eventos",
  "Bloques de estudio".
- **"Descargar .ics"** → enlace a `GET /api/calendario/descargar` (copia suelta que no se actualiza).
- **"Cambiar enlace"** → `POST /api/calendario` con confirmación ("El enlace anterior deja de funcionar; tendrás que volver a
  agregarlo"). **"Desconectar"** → `DELETE /api/calendario`.
- Nota fija debajo: "Google tarda hasta un día en mostrar los cambios."
- Sin conexión: deshabilitado, como el resto de acciones.

**Público (sin sesión):** `GET /api/calendario/<token>.ics` es lo que leen Google y Apple. Token inválido o cambiado → 404.

---

<a id="novedades-216"></a>
## ★ Novedades de la v2.16 (24/11/2026) — Avisos (notificaciones push)

Decisión D25. **Migración:** `20261124000000_avisos`. Paquete nuevo: `web-push`.

**Qué avisa Orbit** (nada más, para no cansar):
- **Antes de cada bloque de estudio guardado**, unos 15 min antes: "En 15 min: Examen de Redes · Estudio de 20:00 a 21:00".
- **A las 20:00**, solo si algo vence mañana: "Mañana: Examen de Redes (09:00)" o "Mañana tienes 3 cosas".
- Tocar el aviso abre Orbit en Tu día.

**Para el front — interruptor "Avisos" en el perfil** (sin texto; todo con `src/lib/pwa/avisos.ts`):
- `avisosDisponibles()`: si es false, mostrar "En iPhone, primero instala Orbit en tu pantalla de inicio" (o nada en navegadores sin soporte).
- `avisosActivos()`: estado del interruptor en ESTE dispositivo.
- `activarAvisos()` / `desactivarAvisos()` → `{ ok } | { ok: false, mensaje }` (mensaje listo para mostrar). El permiso del navegador se
  pide **solo al tocar el interruptor**.
- `probarAvisos()`: botón "Probar" que manda un aviso de prueba.
- `GET /api/avisos` → `{ configurado, preferencias: { bloques, manana }, dispositivos }`. Si `configurado` es false, ocultar la sección.
- Dos interruptores más: "Antes de estudiar" y "La noche antes" → `PATCH /api/avisos { bloques?: boolean, manana?: boolean }`.
- Solo funciona en la app publicada (o `npm run build` + `npm start`); en `npm run dev` no hay service worker.

**Endpoints:** `POST`/`DELETE /api/avisos/suscripcion` (los usa `avisos.ts`), `POST /api/avisos/prueba`, y
`POST /api/avisos/enviar` (solo el cron de Supabase, con `Authorization: Bearer <AVISOS_SECRETO>`).

---

<a id="novedades-215"></a>
## ★ Novedades de la v2.15 (24/11/2026) — PWA: se instala y funciona sin conexión

Decisión D24. Paquetes nuevos: `@serwist/turbopack`, `serwist`, `esbuild` (devDependencies).

- **Manifiesto:** `src/app/manifest.ts` → `/manifest.webmanifest` (nombre, colores, íconos en `public/icons/`). Abre en `/dia`.
- **Service worker:** `src/app/sw.ts`, servido en `/serwist/sw.js` por `src/app/serwist/[path]/route.ts`. Se registra en el
  layout raíz con `SerwistProvider` y **solo corre en producción** (`npm run build` + `npm start`); en `npm run dev` no guarda nada.
- **Sin conexión:** se ve lo último abierto (páginas y GET de `/api`). Si una pantalla nunca se abrió, sale `/~offline`.
  Nunca se guardan Supabase ni `/api/ia/*`; los POST/PATCH/DELETE necesitan internet.
- **Aviso:** `src/components/pwa/AvisoConexion.tsx` muestra "Sin conexión: ves lo último guardado…" arriba. Se puede restilizar.
- **Privacidad:** al entrar a `/login` o `/registro` se borran las cachés con datos del usuario (`src/lib/pwa/cache.ts`).
- **Pendiente para el front (opcional):** botón "Instalar Orbit" con el evento `beforeinstallprompt` (Android/Chrome) y, en iPhone,
  una nota: Compartir → "Agregar a inicio".
- **Probar:** `npm run build` y `npm start`, abrir `http://localhost:3000`; en Chrome aparece "Instalar". En DevTools → Application
  se ven el manifiesto y el service worker; con Network → Offline se prueba sin conexión.

---

<a id="novedades-214"></a>
## ★ Novedades de la v2.14 (23/11/2026) — Energía por momento del día, sin texto libre

**Sin migración** (todo va en `usuarios.ritmo` y `senales_aprendizaje`, que ya existen). Decisión D23.

**Regla nueva:** lo que el estudiante dice de sí mismo (cuándo rinde, cómo está hoy, cuánto tardó) se responde con
**botones, selectores o chips, nunca con texto libre**. El único texto libre que queda es la captura (el mensaje o la foto del docente).

**0. Se retira "Cuéntale a Orbit tu semana"**
- `POST /api/perfil/ritmo/interpretar` **ya no existe** (404). Quitar el cuadro de texto y `interpretarSemana` de `contratoPerfil.ts`.
- Trabajo, gimnasio, etc.: se agregan en el horario como clase fija sin materia (`POST /api/eventos`), con días en botones y horas con selector.

**1. Mi ritmo trae la energía** (`GET /api/perfil` y `PATCH /api/perfil`)
```ts
ritmo: {
  desde, hasta, maxHorasDia, diasLibres,            // igual que antes
  energia: { manana: Nivel; mediodia: Nivel; tarde: Nivel; noche: Nivel };  // Nivel = 'alta' | 'normal' | 'baja'
  energiaPreguntada: boolean;                       // ya vio las dos preguntas (respondió o saltó)
  menosEstudio: number[];                           // días (1–7) con la mitad del tope ("sueles estar cansado")
  franja: 'manana' | 'tarde' | 'noche' | null;      // SOLO compatibilidad: primer momento alto. No usar en pantallas nuevas.
}
```
- Momentos: **mañana** (inicio del horario–12:00), **mediodía** (12:00–15:00), **tarde** (15:00–19:00), **noche** (19:00–fin del horario).
- **Las dos preguntas de la primera vez** (se pueden saltar): "¿Cuándo te concentras mejor?" y "¿Cuándo te cuesta más?",
  con botones Mañana · Mediodía · Tarde · Noche · No sé. Guardar:
  `PATCH /api/perfil { ritmo: { energia: { <mejor>: "alta", <cuesta>: "baja" }, energiaPreguntada: true } }`
  ("No sé" = no mandar ese momento; saltar = solo `energiaPreguntada: true`). No dejar elegir el mismo momento en las dos.
- **Un toque por momento** en el perfil: cicla alta → normal → baja → alta. `PATCH /api/perfil { ritmo: { energia: { tarde: "baja" } } }`.
- `PATCH { ritmo: { franja } }` (front viejo) sigue funcionando: ese momento pasa a alta.

**2. `GET /api/perfil/energia`** — el mapa del perfil
```ts
{
  momentos: [{ momento, nombre: 'Mañana', desde: '07:00', hasta: '12:00', disponible: boolean, nivel: Nivel, aprendido: boolean }],
  preguntar: boolean,   // true = mostrar las dos preguntas (nunca las vio)
  sugerencia: { texto: string, cambio: { energia: {...} } } | null
}
```
- `aprendido: true` = Orbit lo marcó como alto por su cuenta (el usuario no eligió ninguno). Mostrar una etiqueta "aprendido".
- `disponible: false` = ese momento queda fuera de su horario de estudio (pintarlo apagado).
- `sugerencia`: "Últimamente mueves tus bloques a la noche. ¿Marco ese momento como el mejor para ti?". Botones
  **Sí** → `PATCH /api/perfil { ritmo: sugerencia.cambio }` · **No** → nada. Aparece una sola vez (no se repite en 60 días).

**3. Plan de estudio: cada bloque trae su momento y su razón** (`GET /api/plan/[tareaId]`)
```ts
propuesta.bloques: [{ inicio, fin, minutos, tipo, demanda: 'profundo' | 'practica' | 'repaso', momento, razon: string | null }]
```
- Mostrar `razon` debajo del bloque cuando no es null: "Tu mejor momento", "Repaso al final del día", "Único hueco libre antes de la fecha".
- El estudio profundo va donde hay energía alta y no donde es baja (salvo que no quede otro hueco); el repaso, al final del día.
- Orbit aprende sin preguntar: mover un bloque a otra hora del **mismo día** le enseña tu mejor momento; moverlo a otro día no.
  El front no hace nada extra: basta con mandar `origen: "usuario"` en los bloques movidos (como ya lo hace).

**4. "¿Cómo estás hoy?"** — arriba de Tu día, tres botones opcionales: **Con energía · Normal · Cansado**
- `GET /api/dia/animo` → `{ hoy: 'energia' | 'normal' | 'cansado' | null, sugerencia: { texto, cambio: { menosEstudio } } | null }`.
  `hoy` marca el botón ya elegido. Sin respuesta, no insistir ni notificar.
- `POST /api/dia/animo { estado }` → `{ estado, propuesta: { cambios: [{ id, tareaId, titulo, de: { inicio, fin }, a: { inicio, fin }, razon }], mensaje } }`.
  - **Cansado:** el estudio profundo de hoy pasa a otros días (si alcanza el tiempo). `mensaje` dice qué se mueve y qué no
    ("No puedo mover «Examen de Redes»: no queda otro día antes de la fecha.").
  - **Con energía:** un bloque futuro traído a hoy. `mensaje` = "¿Adelanto 1 h de «Redes» para hoy a las 20:00?".
  - **Normal:** `cambios: []`, `mensaje: null`.
  - **No mueve nada.** Mostrar los cambios (de → a) y, si acepta: `POST /api/dia/reacomodar { cambios: [{ id, inicio: a.inicio, fin: a.fin }] }`.
- `POST /api/dia/reacomodar` → `{ bloques }`; 400 regla, 404 bloque, 409 ya empezó. Todo o nada. Después, recargar Tu día.
- `sugerencia` (pocas veces): "Los lunes sueles tener poca energía. ¿Te pongo menos estudio ese día?" →
  **Sí** = `PATCH /api/perfil { ritmo: sugerencia.cambio }`. Aparece una sola vez (no se repite en 60 días).

**5. "Lo que Orbit sabe de ti"** dice ahora "Sueles estudiar en la noche, así que Orbit pone ahí tu estudio más exigente"
solo cuando lo aprendió (si el usuario eligió su momento, no lo repite). "Empezar de cero" también olvida los "¿Cómo estás hoy?".

---

<a id="novedades-213"></a>
## ★ Novedades de la v2.13 (18/11/2026) — Perfil: Mi ritmo, lo aprendido y el semestre

**Migración:** `20261118010000_ritmo`. Pantallas sugeridas en `claude/traspaso-perfil.md`.

**1. Mi ritmo** (cambia cómo planifica Orbit para ESE usuario)
- `GET /api/perfil` trae `ritmo: { desde, hasta, maxHorasDia, diasLibres, franja }` y `ritmoPorDefecto`.
- `PATCH /api/perfil { ritmo: {...} }`: cambio parcial; `ritmo: null` vuelve a los valores por defecto (07:00–22:30, 4 h, sin días libres, franja aprendida).
  - Reglas: al menos 2 h entre `desde` y `hasta`; `maxHorasDia` de 1 a 8; al menos un día con estudio; `franja` = `manana`, `tarde`, `noche` o `null`.
  - **400** con un mensaje claro si algo no cumple.
- Lo usan la propuesta del plan, los huecos, `horasLibres` y `faltanHoras`. `/api/agenda` trae `ventana: { desde, hasta, diasLibres, maxHorasDia }`.

**2. Cuéntale a Orbit tu semana** (IA)
- `POST /api/perfil/ritmo/interpretar { texto }`. Ejemplo de texto: "trabajo martes y jueves de 6 a 9 de la noche, los domingos descanso, rindo más de noche".
- Devuelve `{ ritmo, cambios, compromisos: [{ titulo, diasSemana, hora, horaFin }], resumen: string[] }`. 422 si no entendió nada.
- **No guarda nada.** Si el usuario acepta:
  1. `PATCH /api/perfil { ritmo }`;
  2. `POST /api/eventos` por cada compromiso (clase fija **sin materia** = tiempo ocupado).

**3. Lo que Orbit sabe de ti**
- `GET /api/perfil/aprendizaje` → `{ conociendo, frases, datos }`: frases en palabras, sin números ni factor personal.
- `DELETE /api/perfil/aprendizaje` = "Empezar de cero" (olvida horas y horarios aprendidos; tareas, planes y ritmo quedan).

**4. Tu semestre a la vista**
- `GET /api/perfil/semestre` → `{ semanas, semanaPesada, materiaMasPesada, materias, porPlanificarHoras, proximoExamen }` (próximas 8 semanas).
- `semanaPesada` trae un `mensaje` listo ("La semana del 23 al 29 nov es la más cargada: ~20 h… Conviene empezar antes.").

---

<a id="novedades-212"></a>
## ★ Novedades de la v2.12 (18/11/2026) — Calendario Semana y Mes

Respuesta a `claude/traspaso-calendario.md`. **Migración:** `20261118000000_duracion_examen`.

**A. `plan` en cada tarea** (`GET /api/tareas` y `GET /api/agenda`):
```ts
plan: { bloques: number; minutos: number; proximo: string | null } | null
```
- Cuenta **todos** los bloques guardados (aceptados o cumplidos, pasados y futuros), estén o no en el rango pedido. Los omitidos no cuentan.
- `proximo`: inicio del primer bloque que todavía no terminó. `null` en `plan` = sin bloques.

**B. `duracionMin`** (solo `examen` y `exposicion`; en otros tipos, `null`). Es lo que **dura** el examen, no las horas de estudio (`duracionEstMin`).
- Sale de la captura: "de 10:00 a 12:00" (`hora` y `horaFin`) o "dura 2 h". "15 min por grupo" no cuenta. Sin dato, `null`.
- Viene en los GET y en cada ítem del borrador. Confirmar y `PATCH /api/tareas/{id}` aceptan `duracionMin` (1–600 o `null`).
- Con hora definida y `duracionMin`, ese tramo cuenta como **ocupado** en la propuesta del plan, en `horasLibres` y al guardar un plan.
- `fechaLimite` de un examen = **hora de inicio** si `horaDefinida: true`. Con `horaDefinida: false` la hora es interna: no lo dibujes como bloque.

**C. `ventana`** en `GET /api/agenda`: `{ desde: "07:00", hasta: "22:30" }`. Es la que usa Orbit para huecos, sugerencias y
`horasLibres` (con 15 min de margen y máx. 4 h de estudio por día). Úsala para "X h libres".

**Exámenes siempre como tarea:** si la IA lee como evento algo que se llama examen, parcial, final, control, exposición o defensa,
se guarda como tarea de ese tipo, con su duración y lo que haya que estudiar.

---

<a id="novedades-211"></a>
## ★ Novedades de la v2.11 (17/11/2026) — apodo en el perfil

**Migración:** `20261117000000_apodo` (`npx prisma migrate deploy` + `generate`).
- `usuarios.nombre` es el nombre de registro y **no se edita**. `usuarios.apodo` es cómo quiere el usuario que Orbit lo llame.
- En toda la app se muestra `apodo || nombre`: el saludo de `/dia` y la cabecera de `/perfil`. Las dos pantallas leen de la tabla `usuarios`.
- `GET /api/perfil` → `{ nombre, apodo, nombreVisible, correo }`.
- `PATCH /api/perfil { apodo: string | null }`: hasta 40 caracteres; `""` o `null` quita el apodo. Supabase Auth no se toca,
  así que el cambio se ve al instante.
- "Editar perfil" ahora edita el **apodo**. Ya no llama a `supabase.auth.updateUser`.

**Sin "Reabrir" (decisión de JP, 17/11):** lo que pasa se cierra solo y no se reabre a mano.
- `/dia` muestra en "Ya pasaron" solo lo que pasó **ayer y hoy**. Lo anterior se ve solo en el calendario (semana o mes), tocando la tarea.
- Si el docente posterga, el usuario **cambia la fecha** (`PATCH { fechaLimite }` a una fecha futura) y la tarea vuelve sola a pendiente.
- Si igual llega `PATCH { estado: "pendiente" }` sobre una tarea pasada, el back la protege solo ese día y al siguiente la vuelve a cerrar.

---

<a id="novedades-210"></a>
## ★ Novedades de la v2.10 (10/11/2026) — pantalla "Planificar estudio"

Respuesta a `claude/traspaso-plan-estudio.md`. **Migración:** `20261110010000_origen_bloques` (`npx prisma migrate deploy` + `generate`).

**A. La sugerencia (`GET /api/plan/{tareaId}` → `propuesta`)**
- Bloques de **1 h o más** (60, 90, 120 min), que **empiezan en :00 o :30**. Los huecos de menos de 1 h no se sugieren.
- 15 min de margen antes y después de cada clase, evento o bloque de otra actividad (ya existía).
- Máx. 4 h de estudio y 2 h de la misma materia por día; repartido en varios días.
- El repaso del día antes del examen dura **1 h** (antes 30 min).
- Si no alcanza, la propuesta viene incompleta con `faltanMin`. `aviso` sigue llegando; el front puede ignorarlo.
- **`minutosNecesarios` es exacto**, en la misma base que el chip (`estimado.horas × 60`); antes se redondeaba a la media hora.

**B. Guardar (`POST /api/plan/{tareaId}`)**
```
Body: { bloques: [{ inicio, fin, tipo?: "estudio" | "repaso", origen?: "orbit" | "usuario" }] }
```
- Inicio y fin en cuartos de hora (:00, :15, :30, :45), de 30 min a 4 h.
- **400** si un bloque:
  - empieza antes del cuarto de hora actual;
  - termina después de la fecha (sin hora definida: fin de ese día);
  - se cruza con una clase, un evento o un bloque de otra actividad (sin margen: pegado a una clase vale);
  - se cruza con otro bloque del plan.

  El mensaje dice cuál y con qué, por ejemplo: "Bloque 2 (mié 09:30): se cruza con «Redes II»".
- El tope de 4 h por día **no** se valida.
- **Manda `tipo`** para que el repaso no se guarde como estudio. El back usa `tipo`, no `motivo`.
- **Bloque en curso** (empezó y no terminó): se conserva tal cual y no se edita. Si el front lo reenvía igual, se ignora; si otro bloque lo pisa, 400.
- Un bloque guardado que ahora está en `conflictos` (cayó encima una clase nueva) da 400 si se reenvía: el usuario tiene que quitarlo o moverlo.
- `choques` sigue llegando, siempre vacío.

**C. Origen.** Cada bloque guarda `origen` (`orbit` = la sugerencia sin tocar; `usuario` = puesto o ajustado a mano; sin dato = `usuario`).
Se devuelve en `guardado` y en la respuesta del POST. La Fase 3 lo usa para los votos de franja.

**D. Grilla.** `GET /api/agenda` trae `clases`, `eventos` y `bloques` de todas las actividades (con `tarea.id`: separa los de esta tarea), hasta 62 días.
Orbit sugiere solo hasta las 22:30; a mano se acepta hasta el final de la grilla.

**E. Plan guardado.** `guardado` y `propuesta` vienen por separado. Cada bloque de `guardado` trae ahora `origen` y `enCurso`.
El POST reemplaza todos los bloques que todavía no empezaron.

---

<a id="novedades-29"></a>
## ★ Novedades de la v2.9 (10/11/2026) — tarjeta de tarea en "Tu día"

Respuesta a `claude/traspaso-tarea-dia.md`. Sin migración.

**A. `estimado` en las tareas guardadas.** `GET /api/tareas`, `GET /api/agenda` (sus `tareas`) y las respuestas de
`POST /api/tareas` y `PATCH /api/tareas/{id}` traen `estimado: { horas, carga, razones }`, igual que el borrador
(`null` si la tarea no tiene horas).
- `razones: []` si las horas las puso el usuario (`horasDelUsuario: true`) o si la tarea se creó a mano.
- Las tareas guardadas desde la v2.4 también traen razones: se calculan con la lectura guardada.
- **Ya no se devuelve `estimacion`** (interna: dificultad, lectura de la rúbrica, factor personal). No existe `GET /api/tareas/{id}`.

**B. "No te alcanza el tiempo".** `prioridadCalculada` trae dos campos nuevos, en la misma base que el chip (horas netas, sin colchón):
- `horasLibres`: horas libres reales para esta tarea hasta su fecha y hora. Se calcula con los huecos del horario (tope de 4 h
  de estudio por día), restando lo que vence antes y sumando los bloques ya planificados de esta tarea.
- `faltanHoras = max(0, estimado.horas − horasLibres)`.
- Texto: "Hasta mañana a las 09:00 te queda ~`horasLibres` libre. Te faltarían ~`faltanHoras`".
  **Borde ámbar si `faltanHoras > 0`** (no usar `sobrecargaHoras`, que lleva colchón y solo sirve para ordenar).
- Guardar o borrar un plan, o confirmar un borrador, actualiza estos números en la siguiente carga de `/api/tareas`.

**C. Lo que ya pasó (sin cambios, verificado).**
- Cierre automático: a la hora + 1 h, o al terminar el día si no tiene hora. Queda `estado: "completada"` con `cerradaSolaEn`.
- `PATCH { estado: "pendiente" }` = **Reabrir**: no se vuelve a cerrar sola.
- `GET /api/agenda` devuelve las tareas del rango en cualquier estado (máx. 62 días): los últimos 7 días sirven para "Ya pasaron".

---

<a id="novedades-28"></a>
## ★ Novedades de la v2.8 (10/11/2026) — tarjeta del borrador ("Revisa antes de guardar")

Respuesta al traspaso del chat de front (`claude/traspaso-tarjeta-borrador.md`). Requiere migración: `npx prisma migrate deploy`
y `npx prisma generate` (con el servidor apagado).

**Campos nuevos por ítem del borrador** (`/api/ia/extraer` y `/api/ia/extraer-imagen`):
```ts
{
  estimado: { horas, carga, razones: string[] },   // tareas. razones: máx. 3, ≤ 60 caracteres, para la burbuja "Por qué ~5 h"
  tipoSeguro: boolean,                              // false → abrir Detalles con "¿Qué tipo de actividad es?" (eventos/clases: true)
  notas: { categoria: "llevar" | "temas" | "bibliografia" | "duracion" | "otros"; texto: string }[],
  origen: string | null,                            // trozo del mensaje del que salió el ítem ("Tu mensaje"); foto/PDF sin datos personales
  diasClase: number[]                               // tareas: días con clase de su materia (1 = lun … 7 = dom) → puntos del calendario
}
```
- **Razones**: frases simples ("Temas: OSPF, EIGRP y 3 más", "Tiene varias partes y es en grupo"). Sin rangos, posiciones ni factor
  personal. **Solo se muestran si el usuario toca el chip** (ver guía, regla 3).
- **`clase`** viene siempre resuelta (tarea, evento o evento_fijo): el front no la pregunta.
- **Notas**: una nota por tema, por cosa que llevar y por fuente; ya vienen sin repetidas y ordenadas por categoría. Lo que antes
  llegaba pegado en `descripcion` ("Llevar: …", "Bibliografía: …", "Temas: …") **ya no se pega**: ahora va solo en `notas`.
  La `descripcion` de la IA sale también como nota `otros`.
- Ya no viajan al front `estimacion` (la lectura de la rúbrica) ni `preparacion`. `evidencia` sigue por compatibilidad (= `origen`).

**Guardar notas**
- `POST /api/ia/confirmar`: cada ítem de tarea o evento acepta `notas` (la lista completa, como quedó en la tarjeta). Si no se manda,
  se guardan las que leyó la IA. Formato inválido → 400.
- **`descripcion`: ya no hace falta mandarla** (mándala `null`). La descripción de la IA vive como nota `otros`. Si igual llega, el back
  no la guarda dos veces: la descarta si es igual a una nota o a la descripción original de la IA (así, si el usuario quitó esa nota,
  no vuelve). Solo se guarda un texto distinto, escrito por el usuario.
- `PATCH /api/tareas/{id}` y `PATCH /api/eventos-puntuales/{id}` aceptan `notas` (lista completa; `[]` = sin notas).
- `GET` de tareas, eventos y agenda devuelven `notas` (o `null` si nunca tuvo).

**"Añade algo más" → `POST /api/ia/notas`** (decisión de JP: la IA lo reparte en las mismas categorías)
```
Body: { texto: string (1–500), titulo?: string }
200 { notas: [{ categoria, texto }], ia: boolean }
```
- **No guarda nada**: el front agrega las notas a la tarjeta y se guardan al confirmar (o con `PATCH { notas }`).
- Tarda ~1–3 s. Si la IA falla o pasa de 6 s, devuelve el texto tal cual como una nota `otros` con `ia: false` (nunca error).
- Mientras espera: mostrar el texto escrito como nota "pendiente" (atenuada) y reemplazarla con lo que llegue.

**Hora de clase al cambiar la fecha → `POST /api/ia/revisar`**
- Cada tarea trae ahora `horaClase: { inicio, fin, motivo } | null`: la clase de esa materia el día de la fecha, buscada en las
  clases guardadas **y en las del mismo borrador** (por eso conviene esto y no calcularlo con `/api/eventos`).
  - Con `horaClase` → "¿Es en horario de clase, 16:00 – 17:30?" · **Sí** / **Otra hora**.
  - `null` y la tarea tiene materia → "¿A qué hora? No tienes X este día."
  - Sin materia → no viene `horaClase` útil (`null`): preguntar la hora directamente.
- También trae `diasClase` (días con clase de esa materia): al cambiar la materia en la tarjeta, actualiza los puntos del calendario.
- En el borrador inicial sigue `horaPropuesta` (exámenes y exposiciones sin hora), con el mismo formato.

---

<a id="novedades-27"></a>
## ★ Novedades de la v2.7 (08/11/2026) — respuesta al informe del front

**Altos (corregidos)**
1. **Cierre automático sin hora definida.** Si `horaDefinida = false`, la hora guardada (08:00, 23:59) es interna y ya no cuenta:
   la tarea se cierra recién cuando terminó ese día en la zona del usuario. Con hora definida, 1 h después de esa hora.
2. **Reabrir.** Al pasar una tarea de `completada` o `no_realizada` a `pendiente` o `en_proceso` (cerrada sola o a mano), ya no se
   vuelve a cerrar sola. Si además se cambia `fechaLimite`, la nueva fecha sigue la regla normal.
3. **`GET /api/plan/{tareaId}` devuelve TODOS los bloques futuros** de la tarea en `guardado`, aunque hayan quedado después de un
   nuevo vencimiento. Esos salen también en `conflictos` con el motivo "Termina después de la fecha de la actividad", para
   quitarlos o reemplazarlos.
4. **Lint global** corregido (`prefer-const` en `resolverFecha.ts`).

**Medios (resueltos)**
- **`venceCon` hacia un existente.** Si el destino del borrador se omitió por duplicado, la tarea dependiente puede enviar
  `venceConExistente: { clase: "tarea", id: duplicado.tarea.id }` (o `clase: "evento"`). El backend verifica que sea del usuario y
  vincula. Si no es válido, se guarda sin vínculo (no falla). Ya no hace falta bloquear la confirmación.
- **Duración `null`.** Borrar las horas (`PATCH { duracionEstMin: null }`) = **volver a la estimación automática**: el backend
  restaura las horas estimadas guardadas (o deja `null` si nunca hubo estimación) y `horasDelUsuario` pasa a `false`.
- **Señales.** Los votos de franja ya no se duplican al reintentar (cuenta el último plan guardado de cada tarea) y la pregunta
  semanal se elige y registra en una transacción: dos pedidos a la vez no muestran dos preguntas.
- **Planes lejanos.** El planificador carga solo los últimos 28 días antes de la fecha: un vencimiento lejano ya no devuelve cero bloques.

**Para repetir:** las 10 pruebas de la sección 10 del informe del front.

---

<a id="guia-ux"></a>
## ★ Guía de experiencia de usuario — Fases 1 a 3

> Para las pantallas nuevas (horas estimadas, plan de estudio, pregunta de la semana). Usa la tipografía (Geist),
> los colores y las animaciones `orbit-*` que ya están en `globals.css`. Si algo de esta guía choca con lo que ya
> funciona bien en la app, dilo antes de cambiarlo.

### Principios (no romperlos)

1. **Orbit propone, el usuario decide con un toque.** Nunca un formulario para algo que Orbit ya sabe.
2. **Cero mantenimiento.** No pedir marcar tareas ni bloques, no confirmar dos veces, nada de notificaciones insistentes.
   Si el usuario no hace nada, todo está bien.
3. **Solo horas.** Se muestra "~6 h". La dificultad nunca aparece como número ni texto: solo como color (`carga`).
   Las razones (`estimado.razones`) solo se muestran si el usuario las pide (burbuja al tocar el chip). Nunca el factor
   personal, rangos ni supuestos de la estimación (v2.8).
4. **Una acción principal por pantalla.** Lo secundario va como enlace de texto ("Ahora no", "Cancelar").
5. **Calma.** Animaciones de 400 ms o menos con las clases `orbit-*` existentes; respetar `prefers-reduced-motion`.

### Colores

| Uso | Color |
|---|---|
| Texto · secundario · borde | `#263D34` · `#647168` · `#E3E8DE` |
| Acción principal · foco | `#35695D` · `#28746B` |
| Aviso (fondo · texto) | `#FCF2DE` · `#916820` |
| Éxito (fondo · texto) | `#E7F8EF` · `#1F5D50` |
| Error | `#A34955` |
| Carga ligera · media · pesada | `#82AB95` · `#C5A355` · `#C98B7A` |

La carga se pinta como **punto o borde izquierdo de 3 px**, nunca como etiqueta. Para lectores de pantalla:
`aria-label="Carga media"` (no visible).

### Formato de horas

`< 1 h` → "~45 min" · `1 h` → "~1 h" · `6.5` → "~6 h 30". Siempre con "~": es una estimación.

### Pantalla por pantalla

**1. Tarjeta del borrador (tarea)**
- Chip "~6 h 30" con el punto de color de la carga, a la derecha de la fecha. Eventos y clases no llevan chip.
- Fecha deducida (`opcionesFecha` de una opción): chip "mar 10 nov · Confirmar" con borde de aviso hasta que lo toque.
- Materia deducida (`seguro: false`): se muestra con un "¿Es Anatomía Patológica?" de un toque, no como error.

**2. Después de confirmar: invitación al plan**
- Solo si alguna tarea tiene `estimado.horas >= 1`. Una sola invitación, para la que vence antes:
  "Necesita ~6 h. Te armé un plan con tus horas libres." → **Ver plan** (botón) · Ahora no (texto).
- Las demás tareas quedan con un enlace "Planificar" en su tarjeta. No apilar invitaciones.
- "Ahora no" cierra y no vuelve a preguntar por esa tarea.

**3. Vista del plan** (hoja inferior en móvil, panel lateral en escritorio)
- Encabezado: título de la actividad y "~6 h hasta el mié 11".
- Grilla de la semana, con el mismo estilo que la mini semana del horario (`BorradorHorario`):
  - Huecos libres (`huecos`): áreas muy suaves con borde punteado.
  - Bloques propuestos: color de la materia al 30 %, con entrada `orbit-bloque`. El repaso lleva una marca "R".
  - Si la fecha está a más de 7 días: pestañas por semana.
- Interacciones:
  - Tocar un hueco → agrega un bloque de 60 min en ese punto (ajustado a 15 min y al hueco).
  - Tocar un bloque → "Quitar".
  - Stepper − / + de 30 min → vuelve a pedir `GET ?horas=` (con 300 ms de espera). Si el usuario ya movió bloques a
    mano, avisar antes: "Esto rehace el plan".
- Contador con barra: "4 h de ~6 h" (`minutosPlanificados` / `minutosNecesarios`), con `aria-live`.
- `propuesta.aviso`: franja de aviso arriba de la grilla, tal cual llega.
- Botones: **Guardar plan** · Cancelar. Al guardar: aviso breve "Plan guardado · 6 h" y los bloques aparecen en la agenda.
  Si el POST devuelve `choques`: una línea por cruce bajo el contador ("Se cruza con Farmacología"), sin bloquear.
- Sin huecos: "No quedan horas libres antes del miércoles." y solo el botón Cerrar.

**4. Agenda**
- Bloques de estudio más suaves que una clase: color de la materia al 18 % y borde izquierdo punteado.
  Texto "Estudio · Examen de Redes" o "Repaso · Examen de Redes".
- Tocar un bloque → hoja con "Mover" (abre la vista del plan). Sin ✓ ni ✗.
- Si un bloque está en `conflictos`: punto de aviso y "Se cruza con X. ¿Lo muevo?" → **Mover**.

**5. Pregunta de la semana**
- Tarjeta arriba del día o del calendario (no modal, no notificación), con X para cerrar.
- `texto` + tres botones del mismo tamaño: Menos · Lo justo · Más.
- Al tocar: "Gracias" por 1,5 s y la tarjeta se cierra (`orbit-pop`). Si la cierra con la X, no llamar a nada.

**6. Actividades que ya pasaron**
- Aparecen como hechas (check suave, texto atenuado) sin preguntar nada.
- En su menú, la opción de texto "Reabrir" (`PATCH { estado: "pendiente" }`).

### Lo que NO hacer

- Mostrar dificultad, supuestos de la estimación o el factor personal, o las razones sin que el usuario las pida.
- Pedir marcar tareas o bloques como hechos, o mostrar rachas o porcentajes de cumplimiento.
- Mandar notificaciones para la pregunta semanal o para el plan.
- Abrir la vista del plan sin que el usuario la pida.
- Usar rojo para cosas que no son errores (un plan que no alcanza es un aviso, no un error).

### Accesibilidad

Áreas táctiles de 44 px como mínimo, foco visible (`#28746B`), contraste AA, `aria-live` en el contador y en los avisos.
La carga es lo único que se expresa solo con color, y lleva su `aria-label`.

### Lista para dar por terminado

- [ ] Chip de horas con color de carga en el borrador y en la tarjeta de la tarea.
- [ ] Invitación al plan después de confirmar (una sola) y enlace "Planificar".
- [ ] Vista del plan: grilla, tocar hueco y bloque, stepper, contador, aviso, guardar, choques.
- [ ] Bloques de estudio en la agenda y aviso de conflictos.
- [ ] Pregunta de la semana como tarjeta descartable.
- [ ] Actividades pasadas como hechas, con "Reabrir".
- [ ] Probado en móvil (375 px) y con `prefers-reduced-motion`.

---

<a id="novedades-26"></a>
## ★ Novedades de la v2.6 (08/11/2026)

**Fase 3: Orbit aprende el ritmo del usuario sin pedirle que marque nada.**

1. **No hace falta marcar tareas como hechas.** Al pasar la fecha, el backend las cierra solo (`estado: completada`,
   `cerradaSolaEn` con fecha). No mostrar "¿la hiciste?". Si el usuario quiere reabrir una, `PATCH /api/tareas/{id}` con
   `{ estado: "pendiente" }` y ya no se vuelve a cerrar sola.
2. **Los bloques del plan no se marcan.** Sin ✓ ni ✗. Orbit aprende cuando el usuario cambia el plan (− / +, agregar o
   quitar bloques) y lo guarda con el POST de siempre. No hay que mandar nada extra.
3. **Pregunta de la semana:** al abrir la app, `GET /api/aprendizaje/pregunta`. Si trae `pregunta`, mostrar una tarjeta
   discreta con `texto` y tres botones (Menos · Lo justo · Más) y una forma de cerrarla. Al tocar uno:
   `POST /api/aprendizaje/pregunta` con `{ tareaId, respuesta }`. Si la cierra, no llamar a nada: no vuelve.
   Nunca como notificación.
4. **Las horas ya vienen ajustadas** al usuario en `estimado.horas`. No mostrar el factor ni explicaciones.

---

<a id="novedades-25"></a>
## ★ Novedades de la v2.5 (08/11/2026)

**Fase 2: plan de estudio.** Orbit reparte las horas de una actividad en los huecos libres hasta su fecha.

**Flujo sugerido**
1. Después de confirmar una tarea con `estimado.horas >= 1`, invitación discreta: "Necesita ~6 h. Te armé un plan con tus
   horas libres. **Ver plan** · Ahora no". "Ahora no" no vuelve a preguntar; la tarjeta queda con "Planificar".
2. **Ver plan** → `GET /api/plan/{tareaId}` devuelve `propuesta.bloques` (ya colocados), `huecos` (por día, para tocar un
   hueco y agregar un bloque) y `guardado` (si ya tenía plan).
3. En la vista de semana: tocar un hueco agrega un bloque de 60 min; tocar un bloque lo quita; los botones − / + llaman de
   nuevo al GET con `?horas=6.5` (paso de media hora). Contador: "4 h 10 de ~6 h" con `minutosPlanificados` / `minutosNecesarios`.
4. **Guardar plan** → `POST /api/plan/{tareaId}` con `{ bloques: [{ inicio, fin, tipo }] }`. Reemplaza los bloques futuros
   de esa actividad. Si responde `choques`, avisar ("se cruza con Farmacología").
5. `propuesta.aviso` (por ejemplo, "Solo caben 2 h de ~6 h antes del domingo.") se muestra tal cual.
6. Si `conflictos` trae algo (una clase o evento nuevo cayó encima de un bloque), preguntar antes de moverlo.

**En la agenda:** `GET /api/agenda` trae `bloques` (inicio, fin, tipo estudio/repaso, tarea). Pintarlos con el color
de la materia y menos intensidad que una clase. `tipo: "repaso"` puede llevar una marca.

**Quitar el plan:** `DELETE /api/plan/{tareaId}`. Al completar una tarea, sus bloques futuros se quitan solos.

---

<a id="novedades-24"></a>
## ★ Novedades de la v2.4 (08/11/2026)

**Fase 1: Orbit estima horas, dificultad e importancia de cada tarea.** La IA califica la actividad con una
rúbrica y el backend calcula los números (detalle en `docs/PROMPTS.md` §4). No cambia ningún endpoint; se
**agregan** campos.

**1. Cada tarea del borrador trae `estimado`** (los eventos y clases traen `null`):

```json
"estimado": { "horas": 6.5, "carga": "media" }
```

- Mostrar solo las horas: "~6 h 30".
- `carga` (`ligera` · `media` · `pesada`) es **solo para color** (por ejemplo, el borde o el punto del chip). No mostrar
  la dificultad como número ni como texto, ni explicaciones del cálculo: eso se queda en el backend.

**2. Ya hecho en `borradorCaptura.ts` (cambio mínimo):** `itemParaEnvio` manda `indice` (posición del ítem en el
borrador). Con eso el backend recupera la estimación al confirmar. **No lo quites:** sin `indice` la tarea se
guarda con la estimación general.

**3. Nuevos supuestos del ítem** (no de la estimación; se ven en "Ver origen y supuestos"):
- `fecha deducida del contexto: confírmala` — viene con `opcionesFecha` de una sola opción: el usuario la toca para confirmar.
- `materia deducida por el contenido: X` — `materiaPropuesta` llega con `seguro: false`.
- `vence al empezar «Examen…»` — la entrega vence cuando empieza ese examen o evento.

**4. Nuevos ítems que arma el sistema:** si un evento trae algo que estudiar ("cirugía: semiología de apéndice y
nudos"), el borrador incluye después del evento una tarea **"Preparación: …"** que vence al empezar el evento.

**5. Horarios:** las prácticas ("[4-B]") llegan como clases con título "Materia · Práctica" y la **misma materia**
que la teoría. `BorradorHorario.tsx` ahora nombra cada fila con la materia (no con el título de la primera clase).
Un reporte con dos periodos da a cada clase la vigencia de su periodo.

**6. Tarea guardada:** `prioridad` ya no es siempre "media": sale de la importancia. Nuevos campos en `Tarea`:
`estimacion` (JSON interno con dificultad y razones: no mostrar), `horasDelUsuario` (true si el usuario fijó las horas en el formulario),
`venceConId` / `venceConClase`.

---

<a id="novedades-23"></a>
## ★ Novedades de la v2.3 (29/10/2026)

Captura por **foto, captura de pantalla o PDF**. Referencia completa de la API: **`docs/openapi.yaml`** (Postman: Import → archivo).
Cómo funcionan los prompts: `docs/PROMPTS.md`. Por qué se diseñó así: `docs/DECISIONES.md`.

| # | Cambio | ¿Afecta al front? |
|---|---|---|
| 1 | **Nuevo** `POST /api/ia/extraer-imagen` | Sí: ya está conectado en `CapturaRapida.tsx` |
| 2 | **Nuevo** `src/components/ia/capturaArchivo.ts` (prepara foto o PDF en el navegador) | No hay que tocarlo |
| 3 | `CapturaRapida.tsx`: botón **"Subir foto o PDF"** + línea con el archivo y cómo se verificó | Revisa el diff antes de tu próximo merge |
| 4 | `confirmar` crea solo el **semestre impreso** en el horario y devuelve `periodoCreado` | Opcional: mostrar "Semestre 2-2026 creado" |
| 5 | Aviso en `advertencias` si algo **ya pasó** («Reunión…» ya pasó…) | Ya se muestra en la lista de avisos |
| 6 | Materias nuevas guardan el código como se lee (`SIS-233`, antes `sis233`) | No |
| 7 | Dependencia nueva: `pdfjs-dist` → corre `npm install` después del merge | Sí |

### 1. `POST /api/ia/extraer-imagen`
- **Body:** `{ imagenes: string[] (1–3, data URL JPEG/PNG/WebP, ≤ 4 MB c/u), textoAdjunto?: string }`.
  `capturaArchivo.ts` ya lo arma: achica la foto a 2000 px en JPEG; un PDF se convierte con pdf.js (máx. 3 páginas) y su texto va en `textoAdjunto`.
- **Respuesta:** **el mismo borrador que `/api/ia/extraer`** (`interpretacionId`, `items`, `periodo`, `advertencias`) → se revisa y se confirma igual. Además trae:
  ```ts
  documento: {
    tipo: 'horario' | 'afiche' | 'captura_chat' | 'pizarra' | 'otro';
    fechaReferencia: { fecha: 'AAAA-MM-DD'; origen: 'documento' | 'hoy' } | null; // desde qué día se contó "mañana"
    periodoDetectado: { nombre; inicio; fin; existente: {...} | null } | null;     // semestre impreso en el horario
    revision: { hecha; coinciden; conflictos; correcciones: string[]; diferencias: string[] };
    materias: {            // SOLO horarios: clases agrupadas por materia (para la vista de semana)
      clave; nombre; codigo; color: '#2F6F5E';
      indices: number[];   // posiciones en items[]
      sesiones: { diasSemana; hora; horaFin; aula; indice }[];
      revisar: boolean;    // alguna clase salió de una lectura dudosa
    }[];
  }
  ```
- **Tarda** de 3 a 12 s (un horario se lee dos veces). Mostrar "Leyendo tu horario…".
- **Confianza** en las clases de un horario: **0.95** = las dos lecturas coincidieron; **0.6** = hubo diferencia → resaltar "Revisa esta clase".
- Las clases de un horario ya traen `vigencia` del semestre impreso: **no hace falta preguntar "¿cuándo termina tu semestre?"** si `periodoDetectado` existe.

### 2. Pendiente de UI (lo veremos juntos)
El borrador de un horario hoy muestra una tarjeta-formulario por clase (10 tarjetas). La propuesta:
mini grilla "Así quedará tu semana" con `documento.materias` (un color por materia) + **una tarjeta compacta por materia**
(editar solo al tocar) + arriba solo lo que requiere atención + un botón "Agregar 6 materias y 10 clases".

---

<a id="novedades"></a>
## ★ Novedades de la v2.2 (28/10/2026)

Cambios del backend desde la v2.1 (auditoría del front del 27/10 + interacción manual). Rama `jp`, commits `eac424f` → `ebb1864` y siguientes.

### Resumen

| # | Cambio | ¿Rompe algo del front? |
|---|---|---|
| 1 | `POST /api/ia/confirmar` es **idempotente**: `interpretacionId` pasa a ser **obligatorio** | Solo si alguna vez se llama sin `interpretacionId` |
| 2 | Registro y login **reparan solos** el perfil local si falta | No. Nuevo mensaje de error posible en registro |
| 3 | **Nuevo** CRUD de eventos de una vez: `/api/eventos-puntuales` | No |
| 4 | Clases (`/api/eventos/[id]`): `PATCH` acepta `vigenteDesde` / `vigenteHasta` y valida horas contra lo guardado | No |
| 5 | **Nuevo** `PATCH` / `DELETE /api/periodos/[id]` | No |
| 6 | **Nuevo** `POST /api/ia/revisar`: recalcula duplicados y choques del borrador editado | No |
| 7 | **Eliminado** `POST /api/ia` (atajo legado). `flujoCaptura.ts` quedó solo con `fechaElegidaISO` | Solo si algo todavía lo llamaba (no debería) |
| 8 | `src/app/(dashboard)/layout.tsx` ahora es `async` (3 líneas arriba, sin cambios visuales) | No |

### 1. Confirmar idempotente (resuelve el riesgo crítico de la auditoría)

- `interpretacionId` es **obligatorio**. Sin él → **400** `"Falta interpretacionId (viene en la respuesta de /api/ia/extraer)"`.
- Cada `interpretacionId` se confirma **una sola vez**:
  - Primera vez → **201** `{ creados, omitidos }` (igual que antes).
  - Reintento con el mismo id (se perdió la respuesta, doble envío, red) → **200** `{ creados, omitidos, repetido: true }` con **exactamente** el mismo resultado. **No crea nada**, aunque venga `confirmarNueva: true`.
  - Dos envíos simultáneos: la base deja pasar solo uno; el otro recibe el `200 repetido`.
- **Tratar 200 y 201 como éxito** (`res.ok`). Si `repetido === true` se puede mostrar el mismo resumen.
- "Quiero crear OTRA actividad distinta" = un `extraer` nuevo (otro `interpretacionId`). Un mismo borrador nunca se guarda dos veces.
- Otros estados: **404** `"Interpretación no encontrada"` (id ajeno o inexistente) · **409** `"Esta interpretación ya no se puede confirmar"`.

### 2. Registro y perfil local (resuelve el riesgo medio de la auditoría)

- El perfil local (`usuarios`) se crea con un **upsert idempotente** en: registro, login, enlace de confirmación de correo (`/api/auth/callback`) y entrada al dashboard (`layout.tsx`). Si alguna vez falla, **se repara solo** en la siguiente entrada; el registro ya no lanza excepción.
- El nombre se guarda también en Supabase (`user_metadata.nombre`).
- Nuevo mensaje posible en `/registro?error=`: **"Ese correo ya está registrado. Inicia sesión."** (viene en español: el traductor de errores debe dejarlo pasar tal cual).
- El mensaje tras registrarse ahora es **"Revisa tu correo para confirmar tu cuenta"** (sin voseo), en `/login?mensaje=` codificado con `encodeURIComponent`.

### 3. Eventos de una vez — `/api/eventos-puntuales` (NUEVO)

No confundir con `/api/eventos`, que son las **clases semanales**. Para **listar** sigue usándose `/api/agenda`.

| Método | Ruta | Body | Respuestas |
|---|---|---|---|
| POST | `/api/eventos-puntuales` | `{ titulo, inicio, fin?, descripcion?, ubicacion?, materiaId?, confirmarNueva? }` | **201** `{ evento, choques }` · **409** `{ error, duplicado }` · **400** |
| GET | `/api/eventos-puntuales/[id]` | — | **200** `{ evento }` · **404** |
| PATCH | `/api/eventos-puntuales/[id]` | cualquier campo de arriba (sin `confirmarNueva`) | **200** `{ evento, choques }` · **400** · **404** |
| DELETE | `/api/eventos-puntuales/[id]` | — | **200** `{ mensaje }` · **404** (borrado suave) |

- `inicio` / `fin` en ISO con zona: `"2026-11-02T09:00:00-04:00"`. `fin` es opcional (`null` = sin hora de fin).
- El `PATCH` valida inicio y fin **juntos con lo ya guardado**: mandar solo `fin` anterior al `inicio` guardado → **400** `"La hora de fin debe ser posterior a la de inicio"`. Máximo 14 días de duración.
- `choques` = aviso (no bloquea): `[{ titulo, cuando }]`, con clases vigentes y otros eventos. En el `PATCH` se recalculan con los datos nuevos.
- Duplicado = mismo nombre a menos de 1 h → **409** `{ error: "Ya tienes «X» a esa hora. ¿Es otro?", duplicado: { id, titulo, inicio } }`. Para crearlo igual, reenviar con `confirmarNueva: true`.
- `evento.materia` viene incluida (`{ id, nombre, color } | null`).

### 4. Clases — cambios en `PATCH /api/eventos/[id]`

- Acepta `vigenteDesde` y `vigenteHasta` (ISO o `null`). Útil para una clase que termina antes que el semestre.
- Valida horas y vigencia **combinadas con lo guardado**: `{ "horaInicio": "11:00" }` en una clase que termina a las 10:00 → **400**.
- `POST /api/eventos` también acepta `vigenteDesde` / `vigenteHasta`.

### 5. Periodos — `PATCH` y `DELETE /api/periodos/[id]` (NUEVO)

| Método | Body | Respuestas |
|---|---|---|
| PATCH | `{ nombre?, inicio?: "AAAA-MM-DD", fin?: "AAAA-MM-DD" }` | **200** `{ periodo, clasesActualizadas }` · **400** · **404** · **409** (pisa otro semestre) |
| DELETE | — | **200** `{ mensaje: "Periodo eliminado. Tus clases se mantienen." }` · **404** |

- Al cambiar fechas, las clases que **heredaron** las fechas viejas del semestre se mueven con él (`clasesActualizadas` dice cuántas). Las que el usuario ajustó a mano no se tocan.
- Al cambiar el nombre, se actualiza el `semestre` de las materias que tenían el nombre viejo.
- Tras borrar el periodo vigente, `GET /api/periodos` devuelve `actual: null` y el front vuelve a mostrar "¿Cuándo termina tu semestre?".
- UI sugerida: en Perfil o en el aviso del semestre, [Editar fechas] y [Eliminar] con confirmación propia (no `confirm()` del navegador).

### 6. `POST /api/ia/revisar` (NUEVO) — resuelve "choques y duplicados tras edición"

Recalcula duplicados y choques del borrador **después de que el usuario lo editó**. No llama a la IA ni guarda nada: es instantáneo.

- **Body:** `{ items: [...] }` en el **mismo formato** que `/api/ia/confirmar` (los `ItemConfirmado` armados según §7). Sin `interpretacionId`.
- **200:** `{ items: [...] }`, uno por ítem y en el mismo orden:
  ```ts
  type ResultadoRevision =
    | { indice: number; duplicado: DuplicadoTarea | DuplicadoClase | DuplicadoEvento | null; choques: { titulo: string; cuando: string }[] }
    | { indice: number; error: string };   // ítem incompleto (ej. todavía sin fecha): no bloquea a los demás

  type DuplicadoEvento = { tipoDuplicado: 'seguro'; evento?: { id: string; titulo: string; inicio: string }; pregunta: string };
  ```
- Revisa también **entre ítems del mismo borrador**: dos eventos que se cruzan, o una clase/evento repetido. Esos choques vienen con el sufijo **"(en este borrador)"** en el `titulo`.
- Cuándo llamarlo: al cambiar fecha, hora, días o materia de una tarjeta (con *debounce* de ~400 ms), y antes de [Confirmar todo]. Reemplaza los `duplicado` / `choques` que vinieron de `extraer` para esa tarjeta.

### 7. Eliminado: `POST /api/ia`

- La ruta ya no existe (404/405). No era idempotente.
- De `src/components/ia/flujoCaptura.ts` quedó **solo** `fechaElegidaISO` (lo único que importaba `borradorCaptura.ts`). Si algo más importaba `peticionDe`, `resolverRespuesta`, `confirmarDuplicado`, `solicitudConFecha` o `fechaRapida`, hay que migrarlo a extraer + confirmar.

---

<a id="paso-0"></a>
## 0. Paso 0 — Pregunta qué hay hecho

Pídele que te diga o te muestre:

- Rama en la que trabaja y si ya trajo lo último de `jp` (`git merge origin/jp`).
- Pantallas hechas, a medio hacer y pendientes (login, registro, vista Día, lista de tareas, formulario de tarea, horario semanal, captura rápida…).
- Cómo llama hoy a la API (`fetch` directo, un archivo de servicios, React Query/SWR…).
- Si en algún lugar usa `prioridadCalculada` como **número** (ahora es un objeto).
- Si el horario semanal ya muestra las clases (`EventoFijo`) y cómo calcula el día de la semana.
- Librería de UI (Tailwind, shadcn, otra).

Con eso completa este bloque y devuélveselo para que se lo pase a Juan Pablo:

```md
## Estado del front (lo llena la IA de la compañera)
- Rama y último merge de jp:
- Pantallas hechas:
- Pantallas a medio hacer:
- Cómo se llama a la API:
- Usos de prioridadCalculada como número (archivos):
- ¿El horario semanal filtra clases por vigencia?:
- Bloqueos o dudas para el backend:
```

---

<a id="cambios"></a>
## 1. Qué cambió desde la v1

| Novedad | Qué significa para el front |
|---|---|
| **`POST /api/ia/extraer`** | Un texto ahora puede traer **varias** actividades (tareas, eventos, clases). Devuelve un **borrador** enriquecido. **No guarda nada.** |
| **`POST /api/ia/confirmar`** | Guarda el borrador que el usuario revisó, en una transacción. Crea materias nuevas, clases y tareas. |
| **`GET/POST /api/periodos`** | El semestre del usuario. Las clases duran hasta el fin del semestre. |
| **`Tarea.horaDefinida`** | `false` = "hora por definir". Va en una franja **"Sin hora"** del día. |
| **Tabla `Evento`** | Eventos de **una sola vez** (reunión, charla), con `inicio` y `fin`. Distinto de `EventoFijo` (clases semanales). |
| **`EventoFijo.vigenteDesde / vigenteHasta`** | Una clase solo se muestra dentro de su vigencia (el semestre). |
| **`Materia.codigo`** | Código de la materia, normalizado (ej. `"sis311"`). |
| **Duplicados en clases y eventos** | Confirmar ya no duplica clases ni eventos que existen. |
| **`GET /api/agenda`** | Todo lo de un rango de fechas en una llamada: clases **vigentes**, eventos de una vez y tareas. Es el endpoint del horario semanal. |
| **`PATCH` acepta `horaDefinida`** | Al elegir la hora de una tarea "por definir", se marca como definida. |
| `POST /api/ia` (v1) | **Sigue funcionando** (crea una sola tarea). La captura rápida debería migrar a extraer + confirmar. |

---

<a id="principios"></a>
## 2. Principios del sistema (no romperlos)

1. **La IA percibe, el sistema decide.** La IA solo lee el texto y lo desmenuza. Las **fechas**, la **materia**, los **duplicados** y los **choques** los decide código determinista en el backend. El front **no recalcula** nada de eso: lo muestra y deja que el usuario confirme o corrija.
2. **Nada se guarda sin que el usuario lo confirme** (excepto el atajo `POST /api/ia` con `guardar: true`).
3. **Nada bloquea el guardado.** Si falta algo opcional (hora, materia, horarios), se guarda igual y queda marcado. Lo obligatorio es: título, tipo y fecha en tareas; fecha/hora de inicio en eventos; días y horario en clases.
4. **Lo seguro se propone, lo dudoso se pregunta.** Las preguntas van **una a la vez y con botones**, nunca como un formulario abierto.
5. **Nunca enviar `usuarioId`.** El backend lo toma de la sesión (cookie de Supabase). `fetch('/api/...')` desde la misma app la manda sola.
6. **Los textos del backend se muestran tal cual** (`mensaje`, `pregunta`, `motivo`): ya vienen en español neutro y en tono de sugerencia.
7. **Días de la semana: 1 = lunes … 7 = domingo** (ISO). Si usas `Date.getDay()` (0 = domingo), convierte: `const iso = d.getDay() === 0 ? 7 : d.getDay();`
8. **Zona horaria: America/La_Paz (UTC−4, sin horario de verano).** Las fechas llegan en ISO UTC (`...Z`). Para mostrarlas usa `toLocaleString('es-BO', { timeZone: 'America/La_Paz' })`.
9. Las llamadas a `/api/ia/*` tardan **1–4 s** (llaman a la IA): siempre mostrar estado de carga y deshabilitar el botón mientras tanto.

---

<a id="entorno"></a>
## 3. Preparar el entorno

```bash
git fetch origin
git merge origin/jp
npm install          # dependencia nueva: openai (cliente de DeepSeek)
npx prisma generate  # el schema cambió (Evento, PeriodoAcademico, horaDefinida…)
```

En `.env` (Juan Pablo pasa la key por privado; **nunca** va en Git ni en el grupo):

```
DEEPSEEK_API_KEY=sk-...
IA_PROVEEDOR=deepseek
```

- **No hace falta migrar**: la base de Supabase es compartida y ya tiene todo.
- Si el merge choca en `package-lock.json`, quédate con cualquiera y vuelve a correr `npm install`.
- Con VPN encendida Supabase falla: apagarla.

---

<a id="modelo"></a>
## 4. Modelo de datos que ve el front

```ts
type TipoTarea = 'examen' | 'tarea' | 'entrega' | 'proyecto' | 'exposicion';

type Tarea = {
  id: string;
  titulo: string;
  descripcion: string | null;
  tipo: TipoTarea;
  fechaLimite: string;             // ISO UTC
  horaDefinida: boolean;           // NUEVO. false = "hora por definir" → franja "Sin hora"
  duracionEstMin: number | null;   // null = sin estimar
  dificultad: number | null;       // 1–5
  prioridad: 'alta' | 'media' | 'baja';          // la que marca el usuario
  estado: 'pendiente' | 'en_proceso' | 'completada' | 'no_realizada';
  completadaEn: string | null;     // se llena solo al completar
  origen: 'manual' | 'texto' | 'foto';
  materiaId: string | null;
  materia: { id: string; nombre: string; color: string } | null;
  prioridadCalculada: PrioridadCalculada; // solo en GET /api/tareas
};

type PrioridadCalculada = {
  puntaje: number;                 // 0–100
  nivel: 'critica' | 'alta' | 'media' | 'baja' | 'vencida' | 'ninguna';
  horasNecesarias: number;
  holguraDias: number;
  horasPorDia: number;
  fechaInicioSugerida: string | null;
  sobrecargaHoras: number;         // > 0 = el trabajo no cabe en el tiempo
  mensaje: string;                 // mostrar tal cual
  desglose: {
    urgencia: number; importancia: number;
    horasBase: number; origenHoras: 'estimada' | 'por_tipo';
    factorColchon: number; horasOtrasTareas: number;
  };
};

// Clase semanal (una fila por día: "lunes y miércoles" = 2 filas)
type EventoFijo = {
  id: string;
  titulo: string;
  diaSemana: number;               // 1 = lunes … 7 = domingo
  horaInicio: string;              // "08:00"
  horaFin: string;                 // "10:00"
  ubicacion: string | null;
  materiaId: string | null;
  origen: string;                  // manual | texto | foto | google
  vigenteDesde: string | null;     // NUEVO: inicio del semestre
  vigenteHasta: string | null;     // NUEVO: fin del semestre. Fuera de este rango, NO mostrarla
};

// Evento de una sola vez (NUEVO)
type Evento = {
  id: string;
  titulo: string;
  descripcion: string | null;
  inicio: string;                  // ISO UTC
  fin: string | null;
  ubicacion: string | null;
  materiaId: string | null;
  origen: string;
};

type Periodo = { id: string; nombre: string; inicio: string; fin: string }; // NUEVO

type Materia = { id: string; nombre: string; color: string; semestre: string | null; codigo: string | null };
```

**Tarea vs. evento vs. clase** (importante para el horario):

| | Tiene | Ocupa horario | Dónde se dibuja |
|---|---|---|---|
| **Tarea** | Fecha límite | No | En su día; si `horaDefinida === false`, en la franja "Sin hora" |
| **Evento** | Inicio y fin | Sí, una vez | Bloque en su día y hora |
| **Clase (`EventoFijo`)** | Día de la semana + horas | Sí, cada semana | Bloque repetido, **solo dentro de su vigencia** |

---

<a id="endpoints"></a>
## 5. Endpoints

Todos usan la cookie de sesión. Sin sesión responden **401**.

### 5.1 `GET /api/tareas` (sin cambios)

`{ tareas: Tarea[] }` ordenadas: activas por puntaje → vencidas → cerradas.

### 5.2 `POST /api/tareas` (sin cambios relevantes)

Crear a mano. Acepta `duracionEstMin: null` y `dificultad: 1–5 | null`. Si se parece a otra tarea responde **409** con `{ tipoDuplicado, similitud, tarea, pregunta, sugerenciasDiferencia }`; para crearla igual, reenviar con `confirmarNueva: true` (y el título diferenciado en `titulo`).

### 5.3 `PATCH /api/tareas/[id]` y `DELETE` (sin cambios)

| Acción | Body |
|---|---|
| Completar | `{ "estado": "completada" }` (llena `completadaEn` sola) |
| Reabrir | `{ "estado": "pendiente" }` |
| Reprogramar | `{ "fechaLimite": "..." }` |
| Definir la hora de una tarea "por definir" | `{ "fechaLimite": "2026-10-29T18:00:00-04:00", "horaDefinida": true }` |
| No realizada | `{ "estado": "no_realizada" }` |
| Eliminar | `DELETE` (borrado suave) |

### 5.3b `GET /api/agenda?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` (NUEVO) — el horario

Todo lo del usuario en ese rango (ambos días incluidos, en su zona horaria). Rango máximo: **62 días**.

```json
{
  "desde": "2026-10-26T04:00:00.000Z", "hasta": "2026-11-02T03:59:59.999Z", "zonaHoraria": "America/La_Paz",
  "clases":  [EventoFijo + materia],   // SOLO las vigentes en el rango
  "eventos": [Evento + materia],       // eventos de una vez que se cruzan con el rango
  "tareas":  [Tarea + materia]         // tareas que vencen en el rango (sin prioridadCalculada)
}
```

- Las **clases** vienen una fila por día de la semana (`diaSemana`). El front las repite en cada fecha del rango que caiga en ese día **y** esté entre `vigenteDesde` y `vigenteHasta`.
- Para la **prioridad** de las tareas sigue usándose `GET /api/tareas`.
- `400` si faltan las fechas o el rango no es de 1 a 62 días.

### 5.4 `GET /api/periodos` (NUEVO)

```json
{ "periodos": [Periodo, ...], "actual": Periodo | null }
```
`actual` = el semestre que contiene hoy. Si es `null`, el usuario **todavía no cargó su semestre**: preguntarle antes de guardar clases.

### 5.5 `POST /api/periodos` (NUEVO)

```json
{ "nombre": "II/2026", "inicio": "2026-08-03", "fin": "2026-12-11" }
```
Fechas en **`AAAA-MM-DD`** (sin hora). El backend guarda inicio a las 00:00 y fin a las 23:59, hora de La Paz.

| Código | Cuándo |
|---|---|
| 201 | `{ periodo }` creado |
| 400 | Fecha inválida, o duración < 1 semana o > 1 año |
| 409 | Se cruza con otro semestre (`{ error, periodo }`) |

UI sugerida: "¿Cuándo termina tu semestre?" con nombre (sugerido, ej. "II/2026"), fecha de inicio y de fin, y un botón **[No sé todavía]** que simplemente cierra la pregunta (las clases se guardan sin fin y se pregunta más adelante).

### 5.6 `POST /api/ia/extraer` (NUEVO) — el borrador

```json
{ "texto": "examen de redes 2 lunes teorico, entrega del informe de BD el 29 y tengo clases de redes 2 lunes y miércoles de 8 a 10" }
```
Texto de 1 a 2000 caracteres. **No guarda nada.**

| Código | Cuerpo |
|---|---|
| 200 | `RespuestaExtraer` (abajo) |
| 400 | `{ error }` texto vacío o muy largo |
| 500 | `{ error }` falló la IA → ofrecer cargar a mano |

```ts
type RespuestaExtraer = {
  interpretacionId: string;       // reenviarlo a /api/ia/confirmar
  items: ItemBorrador[];          // 0 a 10 ítems
  periodo: { nombre: string; inicio: string; fin: string } | null;
  advertencias: string[];         // ej. "No encontré ninguna actividad en el texto."
};

type ItemBorrador = {
  // ── Lo que leyó la IA ──
  clase: 'tarea' | 'evento' | 'evento_fijo';
  titulo: string;                 // nombre formal, editable
  tipo: TipoTarea | null;         // solo tareas
  hora: string | null;            // "HH:mm" si el texto la dijo
  horaFin: string | null;         // eventos y clases
  diasSemana: number[];           // clases: [1, 3] = lunes y miércoles
  materia: string | null;         // nombre como lo escribió el usuario (mandarlo como materiaDetectada)
  codigoMateria: string | null;
  descripcion: string | null;     // temas o detalles
  ubicacion: string | null;
  confianza: number;              // 0–1
  evidencia: string;              // fragmento del texto de donde salió (útil para mostrar "de: …")

  // ── Lo que calculó el sistema ──
  inicio: string | null;          // ISO UTC. Tarea: fecha límite. Evento: inicio. Clase: null
  fin: string | null;             // solo eventos
  horaDefinida: boolean;          // false = la hora es supuesta (08:00 examen / 23:59 entrega)
  supuestos: string[];            // "hora" | "anio_siguiente"
  opcionesFecha: { etiqueta: string; fecha: string }[] | null; // fecha ambigua → botones
  faltantes: string[];            // "fecha" | "hora" | "dias" | "periodo"
  materiaPropuesta: PropuestaMateria;
  horaPropuesta: { inicio: string; fin: string; motivo: string } | null; // examen sin hora con clase ese día
  vigencia: { desde: string; hasta: string; periodo: string } | null;   // solo clases
  duplicado: DuplicadoTarea | DuplicadoClase | null;
  choques: { titulo: string; cuando: string }[];   // eventos y clases que se cruzan
};

type PropuestaMateria =
  | { accion: 'vincular'; materiaId: string; nombre: string; seguro: boolean; alternativas: { id: string; nombre: string }[] }
  | { accion: 'crear'; nombre: string; codigo: string | null; clave: string }
  | { accion: 'preguntar_nombre'; codigo: string }
  | { accion: 'ninguna' };

type DuplicadoTarea = {             // en ítems clase "tarea"
  tipoDuplicado: 'seguro' | 'probable';
  similitud: number;
  tarea: Tarea;                     // la que ya existe
  pregunta: string;                 // mostrar tal cual
  sugerenciasDiferencia: string[];  // ej. ["Práctico", "Teórico"]
};

type DuplicadoClase = {             // en ítems clase "evento_fijo"
  tipoDuplicado: 'seguro' | 'parcial'; // parcial = solo algunos días ya existen
  diasExistentes: number[];
  pregunta: string;                 // "Ya tienes «Clases de Redes 2» los lun y mié de 08:00 a 10:00."
};
```

### 5.7 `POST /api/ia/confirmar` (NUEVO) — guardar el borrador

```ts
type BodyConfirmar = {
  interpretacionId: string;        // OBLIGATORIO desde v2.2 (idempotencia): el que devolvió extraer
  fueCorregida?: boolean;          // true si el usuario cambió algo del borrador
  items: ItemConfirmado[];         // 1 a 20; solo los que el usuario quiere guardar
};

type MateriaElegida =
  | { accion: 'vincular'; materiaId: string }
  | { accion: 'crear'; nombre: string; codigo?: string | null }
  | { accion: 'ninguna' };

type ItemConfirmado =
  | { clase: 'tarea'; titulo: string; tipo: TipoTarea; inicio: string; horaDefinida: boolean;
      descripcion?: string | null; materia: MateriaElegida; materiaDetectada?: string | null;
      confirmarNueva?: boolean }
  | { clase: 'evento'; titulo: string; inicio: string; fin?: string | null;
      ubicacion?: string | null; descripcion?: string | null; materia: MateriaElegida; materiaDetectada?: string | null }
  | { clase: 'evento_fijo'; titulo: string; diasSemana: number[]; hora: string; horaFin: string;
      ubicacion?: string | null; vigencia?: { desde: string; hasta: string } | null;
      materia: MateriaElegida; materiaDetectada?: string | null };
```

Respuesta **201**:
```json
{
  "creados": { "tareas": ["id"], "eventos": [], "clases": ["id", "id"], "materias": [{ "id": "…", "nombre": "Redes 2" }] },
  "omitidos": [{ "indice": 1, "titulo": "Informe de Base de Datos", "motivo": "Ya existe «Informe de Base de Datos»" }]
}
```
**400** con `{ error: "Ítem 2: falta la fecha" }` si algo no es válido (no se guarda nada).

**Reintento (v2.2):** el mismo `interpretacionId` otra vez → **200** con el mismo `{ creados, omitidos }` + `repetido: true`, sin crear nada. Ver [Novedades §1](#novedades).

Qué hace el backend (para que no lo dupliques en el front):
- Todo en **una transacción**: si algo falla, no se guarda nada.
- Una materia a crear se crea **una sola vez** aunque la usen varios ítems (y si ya existe con ese nombre, la reutiliza).
- Una clase de `[1, 3]` se guarda como **2 filas** `EventoFijo`, con vigencia del semestre si no mandas `vigencia`.
- **Aprende alias**: si el usuario vinculó lo que escribió ("BD") a una materia ("Base de Datos II"), la próxima vez lo reconoce solo. Por eso siempre conviene mandar `materiaDetectada`.
- **No duplica**: tareas idénticas (salvo `confirmarNueva: true`), clases iguales (mismo día, horario y materia/nombre) y eventos con el mismo nombre a menos de 1 h. Lo que omite lo devuelve en `omitidos`.

### 5.8 `POST /api/ia` — ELIMINADO en v2.2

Ya no existe. Usar extraer + confirmar. Nuevos endpoints de la v2.2: `/api/eventos-puntuales`, `PATCH`/`DELETE /api/periodos/[id]` y `POST /api/ia/revisar` → ver [Novedades](#novedades).

---

<a id="borrador"></a>
## 6. Pantalla del borrador

Flujo: el usuario escribe (o dicta) → `POST /api/ia/extraer` → se muestra una **tarjeta por ítem** → el usuario revisa → **[Confirmar todo]** → `POST /api/ia/confirmar`.

### 6.1 Maqueta

```
┌───────────────────────────────────────────────────────────┐
│ Examen Teórico de Redes 2                     examen      │
│ Lun 26 · ⏱ hora por definir                               │
│   ¿Es en horario de clase, 08:00–10:00?  [Sí] [Otra hora] │
│ Materia: + Crear «Redes 2»                     [Editar]   │
├───────────────────────────────────────────────────────────┤
│ Informe de Base de Datos                      entrega     │
│ Jue 29 · 23:59 (supuesta)                                 │
│ Materia: + Crear «Base de Datos»               [Editar]   │
├───────────────────────────────────────────────────────────┤
│ Clases de Redes 2                             clase       │
│ Lun y mié · 08:00–10:00 · hasta el 11 dic (II/2026)       │
│ Materia: + Crear «Redes 2»                     [Editar]   │
└───────────────────────────────────────────────────────────┘
                                   [Descartar] [Confirmar todo]
```

Recomendado: una **vista previa de la semana** con los ítems nuevos resaltados sobre lo que ya tiene (clases y eventos en su bloque; tareas marcadas en su día).

### 6.2 Cómo pintar cada campo

| Campo | Cómo mostrarlo |
|---|---|
| `titulo` | Editable en línea |
| `clase` / `tipo` | Etiqueta: examen, entrega, proyecto, exposición, tarea, evento, clase |
| `inicio` + `horaDefinida` | Fecha en hora de La Paz. Si `horaDefinida === false`: "⏱ hora por definir" (examen/exposición) o "23:59 (supuesta)" (entrega/tarea) |
| `opcionesFecha` | Fecha ambigua: un botón por opción (`etiqueta`, ej. [Mié 21] [Mié 28]). Sin elegir, no se puede confirmar ese ítem |
| `faltantes` incluye `"fecha"` y no hay `opcionesFecha` | "¿Para cuándo es?" con [Mañana] [Viernes] [Elegir fecha] |
| `horaPropuesta` | "¿Es en horario de clase, {inicio}–{fin}?" [Sí] [Otra hora]. Mostrar `motivo` en chico |
| `materiaPropuesta` | Ver 6.3 |
| `vigencia` (clases) | "hasta el {fin} ({periodo})" |
| `faltantes` incluye `"periodo"` | "¿Cuándo termina tu semestre?" → `POST /api/periodos` (ver 5.5). Se pregunta **una vez**, no por cada clase |
| `faltantes` incluye `"dias"` o `"hora"` (clases) | Pedir días / horario con selectores |
| `duplicado` (tarea) | Mostrar `pregunta` con [Es la misma] (quitar el ítem) · un botón por `sugerenciasDiferencia` · [Otro nombre…] · [Guardar igual] |
| `duplicado` (clase) | Aviso informativo con `pregunta`. Si `tipoDuplicado === 'seguro'`, sugerir quitar el ítem |
| `choques` | Aviso ⚠ "Se cruza con {titulo} ({cuando})". **No bloquea** (resolverlo es de una fase futura) |
| `confianza < 0.6` | Resaltar la tarjeta: "Revisa este ítem" |
| `evidencia` | Opcional, en gris: «de: "examen de redes 2 lunes teorico"» |

### 6.3 Materia propuesta

| `materiaPropuesta.accion` | Mostrar | Color sugerido |
|---|---|---|
| `vincular` y `seguro: true` | "Materia: Redes 2 ✓" | verde |
| `vincular` y `seguro: false` | "Materia: Redes 1 ⚠ ¿o {alternativas}?" con chips para elegir | amarillo |
| `crear` | "Materia: + Crear «Redes 2»" | azul |
| `preguntar_nombre` | "Encontré el código {codigo}. ¿Cómo se llama la materia?" + campo de texto | azul |
| `ninguna` | "Sin materia" | gris |

[Editar] abre un selector con **todas las materias del usuario** + "Crear nueva…". Solo ahí se escribe a mano.

**Importante:** si dos ítems tienen `accion: 'crear'` con la **misma `clave`**, son la misma materia nueva. Si el usuario la renombra en una tarjeta, aplica el cambio a todas las que comparten esa `clave`.

---

<a id="armar"></a>
## 7. De borrador a confirmación: cómo armar el body

Por cada `ItemBorrador` que el usuario **no** descartó, construir un `ItemConfirmado`:

| Campo a enviar | De dónde sale |
|---|---|
| `clase`, `tipo`, `descripcion`, `ubicacion` | Del ítem (o lo que el usuario editó) |
| `titulo` | Del ítem o editado. Si eligió una diferencia de duplicado: `"{titulo} ({opción})"` |
| `inicio` (tarea/evento) | Ver tabla de abajo |
| `fin` (evento) | `item.fin` o lo que eligió |
| `horaDefinida` (tarea) | `true` si el usuario aceptó/eligió una hora; si no, `item.horaDefinida` |
| `diasSemana`, `hora`, `horaFin` (clase) | Del ítem o editados |
| `vigencia` (clase) | `{ desde: item.vigencia.desde, hasta: item.vigencia.hasta }`, o **omitirla** (el backend usa el semestre vigente) |
| `materia` | Ver tabla de materia |
| `materiaDetectada` | **Siempre** `item.materia` (permite aprender alias) |
| `confirmarNueva` (tarea) | `true` solo si el usuario dijo "es otra" ante un duplicado |

**Cómo calcular `inicio` de una tarea:**

| Situación | `inicio` | `horaDefinida` |
|---|---|---|
| Sin cambios | `item.inicio` | `item.horaDefinida` |
| Eligió una opción de `opcionesFecha` | `opcion.fecha` | `item.horaDefinida` |
| Aceptó `horaPropuesta` [Sí] | Mismo día de `item.inicio` a `horaPropuesta.inicio` | `true` |
| Eligió otra hora | Mismo día a la hora elegida | `true` |
| Eligió fecha a mano (faltaba) | Ese día a la hora por defecto: 08:00 examen/exposición, 23:59 el resto | `false` (o `true` si también eligió hora) |

Para armar "día + hora" en La Paz (UTC−4 fijo, sin horario de verano):

```ts
/** "2026-10-26" + "08:00" → "2026-10-26T08:00:00-04:00" (el backend lo acepta tal cual) */
const enLaPaz = (dia: string, hora: string) => `${dia}T${hora}:00-04:00`;

/** Día (AAAA-MM-DD) en La Paz de un ISO que vino del backend */
const diaEnLaPaz = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/La_Paz' }).format(new Date(iso)); // "2026-10-26"

// Aceptó la hora propuesta:
const inicio = enLaPaz(diaEnLaPaz(item.inicio!), item.horaPropuesta!.inicio);
```

**Cómo armar `materia`:**

| Lo que pasó en la tarjeta | `materia` |
|---|---|
| Dejó la propuesta `vincular` | `{ accion: 'vincular', materiaId: propuesta.materiaId }` |
| Eligió otra de la lista | `{ accion: 'vincular', materiaId: elegida.id }` |
| Dejó la propuesta `crear` | `{ accion: 'crear', nombre: propuesta.nombre, codigo: propuesta.codigo }` |
| `preguntar_nombre` y escribió el nombre | `{ accion: 'crear', nombre: escrito, codigo: propuesta.codigo }` |
| "Crear nueva…" a mano | `{ accion: 'crear', nombre: escrito }` |
| Sin materia | `{ accion: 'ninguna' }` |

**Después de confirmar:**
- Toast con resumen: "Se guardaron 2 tareas y 2 clases" (+ "1 ya existía" si `omitidos` no está vacío; mostrar los `motivo`).
- Volver a pedir `GET /api/tareas` (y el horario).
- `fueCorregida: true` si el usuario editó cualquier campo del borrador.

---

<a id="otras"></a>
## 8. Otras pantallas

**Lista de tareas** (`GET /api/tareas`), separada por `prioridadCalculada.nivel`:

| Sección | Niveles | Qué mostrar |
|---|---|---|
| Pendientes | `critica`, `alta`, `media`, `baja` | Color por nivel, `mensaje` bajo el título, aviso si `sobrecargaHoras > 0` |
| Por decidir | `vencida` | [Ya la hice] [Reprogramar] [No la hice] |
| Historial | `ninguna` | Completadas y no realizadas |

**Vista Día** (ya existe): se mantiene. Sugerencias:
- Franja **"Sin hora"** arriba con las tareas `horaDefinida === false` de ese día (badge ⏱).
- Ordenar las tareas por `prioridadCalculada.puntaje`.
- Para pintar el día, usar `GET /api/agenda?desde=<día>&hasta=<día>` (ya filtra clases por vigencia).

**Horario semanal**: una sola llamada a `GET /api/agenda?desde=<lunes>&hasta=<domingo>`. Clases repetidas en su día, eventos en su bloque y tareas en su día (las de `horaDefinida === false` en la franja "Sin hora").

---

<a id="pendiente"></a>
## 9. Lo que todavía NO existe (no conectar; avisar si bloquea)

| Falta | Impacto en el front | Fase |
|---|---|---|
| Foto del horario | `extraer` con imagen | 3 |
| Importar desde Google Calendar (`.ics`) | Mismo borrador, otra entrada | 3b |
| "Estimar con IA" (horas y plan por pasos) | — | 4 |
| Bloques de estudio sugeridos / resolver choques automáticamente | — | 5 |
| Choques entre un evento y una **clase** del mismo borrador al revés (clase nueva vs. evento nuevo) | `revisar` solo marca evento→clase | Menor |

Si necesitas algo de esta tabla para avanzar, usa datos de ejemplo con la misma forma y anótalo en "Bloqueos o dudas para el backend".

---

<a id="ejemplo"></a>
## 10. Ejemplo completo de punta a punta

**1. El usuario escribe:** "examen de redes 2 lunes teorico, entrega del informe de BD el 29 y tengo clases de redes 2 lunes y miércoles de 8 a 10"

**2. `POST /api/ia/extraer` → 200** (resumido):
```json
{
  "interpretacionId": "598bcdfa-…",
  "periodo": { "nombre": "II/2026", "inicio": "2026-08-03T04:00:00.000Z", "fin": "2026-12-12T03:59:00.000Z" },
  "items": [
    { "clase": "tarea", "titulo": "Examen Teórico de Redes 2", "tipo": "examen", "materia": "Redes 2",
      "inicio": "2026-10-26T12:00:00.000Z", "horaDefinida": false, "faltantes": [],
      "materiaPropuesta": { "accion": "crear", "nombre": "Redes 2", "codigo": null, "clave": "redes 2" },
      "horaPropuesta": { "inicio": "08:00", "fin": "10:00", "motivo": "Ese día tienes Clases de Redes 2" },
      "duplicado": null, "choques": [] },
    { "clase": "tarea", "titulo": "Informe de Base de Datos", "tipo": "entrega", "materia": "Base de Datos",
      "inicio": "2026-10-30T03:59:00.000Z", "horaDefinida": false, "faltantes": [],
      "materiaPropuesta": { "accion": "crear", "nombre": "Base de Datos", "codigo": null, "clave": "base datos" },
      "horaPropuesta": null, "duplicado": null, "choques": [] },
    { "clase": "evento_fijo", "titulo": "Clases de Redes 2", "materia": "Redes 2",
      "diasSemana": [1, 3], "hora": "08:00", "horaFin": "10:00", "faltantes": [],
      "materiaPropuesta": { "accion": "crear", "nombre": "Redes 2", "codigo": null, "clave": "redes 2" },
      "vigencia": { "desde": "2026-08-03T04:00:00.000Z", "hasta": "2026-12-12T03:59:00.000Z", "periodo": "II/2026" },
      "duplicado": null, "choques": [] }
  ],
  "advertencias": []
}
```

**3. El usuario acepta la hora propuesta del examen y confirma todo. `POST /api/ia/confirmar`:**
```json
{
  "interpretacionId": "598bcdfa-…",
  "fueCorregida": false,
  "items": [
    { "clase": "tarea", "titulo": "Examen Teórico de Redes 2", "tipo": "examen",
      "inicio": "2026-10-26T08:00:00-04:00", "horaDefinida": true,
      "materia": { "accion": "crear", "nombre": "Redes 2" }, "materiaDetectada": "Redes 2" },
    { "clase": "tarea", "titulo": "Informe de Base de Datos", "tipo": "entrega",
      "inicio": "2026-10-30T03:59:00.000Z", "horaDefinida": false,
      "materia": { "accion": "crear", "nombre": "Base de Datos" }, "materiaDetectada": "Base de Datos" },
    { "clase": "evento_fijo", "titulo": "Clases de Redes 2", "diasSemana": [1, 3],
      "hora": "08:00", "horaFin": "10:00",
      "materia": { "accion": "crear", "nombre": "Redes 2" }, "materiaDetectada": "Redes 2" }
  ]
}
```

**4. Respuesta 201:** 2 materias (Redes 2 **una sola vez** y Base de Datos), 2 tareas, 2 clases (lunes y miércoles), `omitidos: []`.

**5. Al día siguiente escribe** "parcial practico de redes 2 el miércoles" → extraer ahora devuelve `materiaPropuesta: { accion: 'vincular', nombre: 'Redes 2', seguro: true }` y `horaPropuesta: 08:00–10:00` **sacada del horario guardado**. Así se ve que la app "recuerda".

---

*Dudas o diferencias con el código real → anotarlas en "Bloqueos o dudas para el backend" y pasárselas a Juan Pablo.*
