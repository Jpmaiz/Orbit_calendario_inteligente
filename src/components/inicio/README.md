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


## C6: preguntas iniciales v2 (17/12/2026)

Base actual: origin/jp ee1f4c9, integrado por fast-forward en frontend/orbit-ui.
Esta seccion actualiza los destinos de acciones descritos en C1: subir_horario,
agregar y agregar_compromiso usan router.replace('/dia/nueva'); importar_calendario
usa router.replace('/perfil#perfil-calendario'), conforme al encargo C6.
No se modificaron implementaciones de C1-C5 fuera de inicio.

- Preguntas de tipo una: seleccion visible y avance a los 250 ms. Un ref bloquea
  dobles selecciones durante la espera; Atras, Saltar y guardar cancelan el timer.
  Al desmontar se cancelan timer y solicitud. Volver a tocar una respuesta ya
  marcada permite continuar al regresar a una pregunta.
- Chips horarios 20:00, 22:30 y 23:30, con inicio 07:00; Otra hora abre ambos
  selectores. Se conserva el valor previo o porDefecto real del GET, actualmente
  07:00-22:30, y el PUT envia desde/hasta como HH:MM, sin un objeto horario.
- Dedicacion: tarjetas de 64 px con libro y/o maletin SVG. rindeMejor: arco SVG
  y chips con las opciones literales del GET, incluida cualquier variante.
- Progreso con puntos derivados de preguntasVisibles; soloSi y la limpieza de
  respuestas condicionales se recalculan al cambiar dedicacion.
- Armando tu Orbit solo se monta tras un PUT exitoso. Usa resumen sin recortes,
  marca filas cada ~500 ms (mas rapido si hay muchas), termina en <=2500 ms y
  limpia los timers. Resumen vacio o movimiento reducido continuan de inmediato.
  No efectua ninguna solicitud. El resumen completo permanece en FinalInicio.
- Final: dos tarjetas, una columna en movil y dos desde sm. La recomendacion
  conserva titulo, motivo e incluye reales; el modo alternativo usa el unico hook
  useCambiarModo. Se mantiene Elegiste Orbit para... y el estado de modo sr-only.
- Paleta ORBIT, tarjetas de 28 px, foco visible, controles >=44 px y animaciones
  existentes con soporte para reducir movimiento. Fuente heredada Plus Jakarta Sans.

Validacion tecnica: Prisma generate, TypeScript, ESLint de los cuatro TSX, build
Next.js y diff --check correctos. Las 17 pruebas existentes de probar-inicio.ts
pasaron ejecutadas en memoria con esbuild instalado, sin instalar dependencias.
Se verificaron ademas los helpers frontend contra PREGUNTAS y aplicarRespuestas
reales: condiciones, limpieza, horario, saltos, lectura literal y resumen vacio.
Estas verificaciones no sustituyen pruebas funcionales autenticadas.

## C7: matriz para ejecucion con cuenta propia

No hay una sesion propia autenticada disponible en esta ejecucion. No se usaron
cuentas ajenas ni se enviaron correos. No hay evidencia funcional para marcar PASO.
No se encontraron fallos funcionales confirmados para JP; los bloqueos siguientes
son de verificacion y el responsable de un eventual fallo queda por determinar.

| Prueba | Resultado | Evidencia real disponible | Pasos pendientes / reproduccion | Responsable probable |
| --- | --- | --- | --- | --- |
| Foto | PENDIENTE | Pruebas puras de firma, limite y carpeta de usuario pasaron; no prueba Storage | Cuenta propia, subir desde movil, revisar Perfil y Dia, recargar, quitar, confirmar iniciales | Por determinar; front/Supabase si falla |
| Correo | PENDIENTE | Contrato de mensajes paso; inspeccion confirma query y bloqueo de 60000 ms; sin SMTP real | Login con ?correo=<correo-propio>&reenviar=1, enviar, medir 60 s, revisar bandeja/spam | Por determinar; front/JP/Supabase si falla |
| Tu semana | PENDIENTE | Integracion de JP incorporada; sin navegacion autenticada | Abrir tarjeta en cuenta propia, pulsar cada sugerencia, verificar destino y planificacion | Por determinar; front/JP si falla |
| Horas | PENDIENTE | Pruebas de calculo y CSV con BOM pasaron; sin descarga autenticada ni Excel | Cambiar semanas, elegir profesional, descargar CSV, abrir Excel y revisar tildes | Por determinar; front/JP si falla |
| Vocabulario | PENDIENTE | Pruebas puras de modo pasaron; sin recorrido real | Activar profesional, recorrer Dia/Semana/Mes/Perfil y formularios; revisar etiquetas dependientes del modo | Por determinar; front/JP si falla |
| Avisos | PENDIENTE | Cambios PWA de JP integrados; no se guardo un plan real | Guardar plan propio y comprobar aviso; si se repite, borrar solo orbit:burbuja-avisos en esa cuenta | Por determinar; front/JP si falla |

C6 funcional pendiente: recorrido real a 375 px y desktop, doble toque, volver,
saltar, condicionales, rango personalizado, resumen, alternativa, primer paso,
movimiento reducido y errores de red. Sin capturas ni resultados inventados.
No se hicieron cambios de JP para facilitar pruebas. Sin migraciones, push ni PR.
