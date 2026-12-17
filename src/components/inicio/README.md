# Entrega frontend: bienvenida y componentes autónomos

Segunda fase del 17/12/2026. Base JP integrada: 508ddd7, mediante d9bd42e.
Los commits 50a93cd, 45e12f0 y 965262d de la primera fase se conservan.

## C1: acciones completadas

Se conserva el cuestionario de /bienvenida y su API real. FinalInicio muestra el
resumen y la recomendación literalmente. El modo alternativo usa useCambiarModo()
de JP, con bloqueo de envíos duplicados, estado de guardado y error del hook.
El proveedor real envuelve el resultado para que Captura y compromisos respeten
el modo elegido. Si el cambio falla, se conserva el modo anterior.

Acciones reales:
- subir_horario y agregar abren CapturaRapida existente, dentro de su diálogo y
  ProveedorPeriodos real; no se inventan parámetros de navegación.
- importar_calendario abre ImportarCalendario mediante abrirImportar existente.
- agregar_compromiso muestra FijoSemanal existente; guarda eventos sin materia
  mediante su contrato actual.
- Empezar navega a /dia. La activación opcional de avisos conserva BurbujaAvisos;
  sus requisitos de instalación, permisos y configuración siguen vigentes.
- Sin conexión se bloquean cambios y acciones que requieren red.
- Los textos de recomendación y siguientes pasos siguen siendo los devueltos
  por PUT; elegir otro modo no inventa una recomendación nueva.

JP ya incluyó la redirección a /bienvenida cuando inicioListo es false en su
layout de 508ddd7. No se modificó ese archivo. Su presencia se comprobó por
inspección; el recorrido autenticado completo sigue pendiente de prueba real.

## C3 y C4: compatibilidad

Los archivos de foto y reenvío de la primera fase no se reescribieron.
La firma de GET /api/perfil, POST/DELETE /api/perfil/foto y POST /api/auth/reenviar
continúa siendo compatible. Se conservan las pruebas anteriores de procesamiento
de imágenes (incluido EXIF) y login móvil/desktop.

Pendiente: carga/eliminación real en Storage, recepción SMTP, reenvío con cuenta
autorizada y recorrido autenticado de bienvenida. No se utilizó la cuenta del
docente, no se enviaron correos y no se sustituyó backend mediante mocks.

## Integración de la segunda fase

TarjetaSemana y HorasSemana deben insertarse por JP en sus pantallas reservadas.
No se editaron PerfilVista, Día, Semana, layout, vocabulario, APIs, lib ni Prisma.
Los documentos claude/plan-front-entrega-final-2026-12-17.md y
claude/para-front-2026-12-17-entrega-final.md no existen en este checkout.

Los resultados finales de TypeScript, ESLint, build y las pruebas se entregan en
el informe del chat. Sin push, sin PR y sin migraciones.
