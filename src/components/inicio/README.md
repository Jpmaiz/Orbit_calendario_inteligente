# C1: bienvenida parcial con API real

Base integrada: origin/jp 1fb6729, merge local 7937dcf. Entrega 17/12/2026.

## Implementado

- Ruta aislada /bienvenida, protegida por el middleware existente.
- GET /api/perfil/inicio: las preguntas, opciones, ayudas, condiciones y valores
  predeterminados salen de la API. No hay preguntas inventadas ni respuestas simuladas.
- Una pregunta por pantalla, progreso, selección única/múltiple, días y horas.
  Atrás conserva respuestas; Saltar elimina la respuesta, incluidos ambos extremos
  horarios; al cambiar dedicación se excluyen respuestas condicionales ocultas.
- Validador puro existente validarRespuestas, importado de lib/usuarios/inicio:
  no se duplica la lógica de validación ni el cálculo de recomendación.
- PUT /api/perfil/inicio con respuestas o con omitir:true, sin usuarioId.
  Errores del backend tal cual; estados de carga, guardado, reintento y sin conexión.
- Resumen y recomendación reales devueltos por PUT, sin recortarlos.
  Empezar y Omitir todo llevan a /dia. Si ya terminó, ofrece volver a su día.
- BurbujaAvisos existente cuando el backend devuelve sugerirAvisos.
- Un 200 con resumen ilegible no provoca reenvío accidental de las respuestas.

## C1 sigue parcial: conexiones que corresponden a JP

No existen useCambiarModo() ni useVocabulario() en la base revisada.

1. Conectar inicioListo con la entrada automática a /bienvenida en el flujo de
   autenticación/layout de JP. No se editó el layout ni se cambió el registro.
2. Conectar su proveedor y useCambiarModo() para «Prefiero Orbit para…».
   PUT ya persiste el modo recomendado. No se hizo otro PATCH de modo ni se
   creó un hook, proveedor o flujo alternativo que sustituya el trabajo de JP.
3. Los textos de primerPaso y otrosPasos se muestran literalmente; falta
   conectar sus acciones a Captura y compromisos fijos mediante el punto de
   integración que defina JP. No se inventaron query params para abrir paneles.
4. Verificar el vocabulario del dashboard al salir de la bienvenida, en ambos
   modos, cuando publique su integración.

La ruta puede consultar y guardar preferencias reales; no implica que C1 esté
terminada ni que el onboarding se muestre automáticamente a cuentas nuevas.

## C2 y C5

C2 permanece bloqueada: no existe GET /api/resumen/semana.
C5 permanece bloqueada: GET /api/horas existe, pero falta useVocabulario().
No se añadieron tarjetas, mocks, hooks provisionales ni endpoints alternativos.

## Pruebas externas pendientes de C3 y C4

El cambio de foto se conecta desde EditarPerfil y AvatarPerfil, respetando las props
existentes (solo se añade un callback opcional al avatar). AvatarPerfil lee
fotoUrl de GET /api/perfil porque la página todavía entrega metadatos de sesión.
El evento de foto actualiza los avatares montados y cancela lecturas anteriores.
Falta probar POST/DELETE con una cuenta autorizada, bucket avatares y políticas
reales. No se utilizó la cuenta del docente ni se afirma que Storage funcione.

El reenvío toma correo y reenviar=1 de la URL, llama POST /api/auth/reenviar con
email y muestra mensaje/error literalmente. El enfriamiento de 60 segundos
empieza al solicitarlo y usa tiempo absoluto para sobrevivir pestañas inactivas.
Falta probar recepción real en una dirección autorizada con SMTP configurado.
La respuesta 200 del endpoint no demuestra que el correo haya llegado.

Las pruebas visuales autenticadas a 375 px y desktop, las de accesibilidad con
lector de pantalla y el recorrido completo contra Supabase requieren una cuenta
de prueba autorizada y servicios configurados. No se sustituyeron por mocks.

## Validaciones locales realizadas

- TypeScript sin emisión y sin incremental: aprobado.
- ESLint de archivos modificados y npm run lint completo: aprobados.
- npm run build: aprobado; incluye /bienvenida y las APIs integradas de JP.
  Aviso preexistente de Next sobre middleware obsoleto; no se cambió.
- Comprobaciones de presentación con PREGUNTAS, aplicarRespuestas y validadores
  reales de JP: siete preguntas para estudio, ocho para trabajo/ambos; limpieza
  de condicionales y Saltar; rangos, días y energía inválidos; lectura del resumen
  real generado por el módulo. No equivale a probar GET/PUT contra la base.
- Edge headless con imágenes sintéticas locales: JPEG, PNG y WebP se recortan al
  centro, producen WebP 512x512 y respetan tamaño. JPEG con EXIF 6 se orientó
  correctamente antes de recortar. Archivos vacíos y formatos no admitidos se
  rechazaron. Sin subir imágenes ni sustituir endpoints.
- Build servido localmente: login revisado a 375x812 y 1440x1000, sin desbordamiento
  horizontal; enlace Reenviar correo con altura de al menos 44 px. Formulario
  de acceso presente, acción deshabilitada sin conexión y habilitada al volver.
  Sin parámetros no aparece reenvío. La ruta /bienvenida redirige a login sin sesión.
- No se probó el envío ni la cuenta regresiva tras una petición real, la recepción
  SMTP, la escritura en Storage o la persistencia de bienvenida. No se enviaron
  invitaciones, no se usaron cuentas reales y no se crearon mocks de backend.

No se hizo push ni se abrió PR. Cambios propios limitados a la lista de rutas
permitidas; Prisma se generó después del merge y en el build, sin migraciones.
