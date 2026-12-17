# Vocabulario del modo profesional

Propuesta para JP del 16/12/2026. Se revisaron los textos del código en la base
`8d6b34c`; no se realizó una prueba de las pantallas en ejecución.
El objetivo es que Orbit acompañe actividades profesionales y personales con un
lenguaje cotidiano. Este documento no implementa el modo ni modifica contratos.

## Tabla estudiante / profesional

| Estudiante | Base de JP | Recomendación profesional | Criterio |
| --- | --- | --- | --- |
| Estudiante | Profesional | Profesional | Nombre del modo, sin presumir empleo dependiente. |
| Materia | Proyecto | Proyecto | Agrupador de actividades; requiere resolver la colisión con el tipo Proyecto existente. |
| Clase | Compromiso fijo | Compromiso fijo | Cuando se trata de una actividad recurrente con horario. |
| Horario de clases | Horario de trabajo | Agenda de compromisos | Incluye trabajo, actividades personales y cuidados. |
| Tarea | Pendiente | Pendiente | Como actividad por resolver; no sustituir el nombre de todos los tipos por Pendiente. |
| Examen | Plazo | Fecha importante | Como categoría de presentación, sujeto a validar su significado; un examen tiene hora y duración. |
| Bloque de estudio | Bloque de enfoque | Bloque de enfoque | Tiempo reservado para avanzar en una actividad. |
| Estudiar | Avanzar | Avanzar | En acciones con contexto: «Avanzar en la propuesta». |
| Aula | Lugar | Lugar | Puede ser una sala, dirección o enlace de reunión. |
| Semestre / período | Período | Período | Mantiene fechas de inicio y fin; no implica semestre académico. |
| Tu semestre a la vista | Tus próximas semanas | Tus próximas semanas | Describe el resumen temporal sin exigir un calendario académico. |

## Términos recomendados

Usar «actividad» para el conjunto de pendientes, compromisos y eventos.
«Planificar enfoque» y «Añadir un bloque de enfoque» son más claros que «Planificar
avance». Mantener «Entrega», «Evento», «Prioridad», «Duración estimada», «Notas»,
«Guardar», «Cancelar» y «Volver a cargar» cuando su significado no cambie.
«Fecha límite» describe un vencimiento; «Fecha importante» describe una categoría.
Conservar el tono cercano de Orbit, con tuteo, frases breves y sin jerga corporativa.

## Términos ambiguos y decisiones

- **Proyecto:** ya aparece como tipo de tarea en `FormularioTarea.tsx` y
  `PanelPlanEstudio.tsx`. Reemplazar Materia por Proyecto puede producir dos
  campos llamados Proyecto. JP debe elegir la distinción; se propone «Proyecto
  asociado» para el agrupador, conservando el tipo actual hasta su decisión.
- **Examen / plazo:** `AgendaSemanaVista.tsx` presenta exámenes con hora y duración
  como bloques. Un vencimiento no equivale a una cita. «Fecha importante» no
  autoriza a convertirlo en fecha límite ni a cambiar su tratamiento temporal.
  Si la actividad es realmente un examen de certificación, conservar «Examen».
- **Pendiente:** puede significar una actividad o su estado. «Pendientes
  completados» se entiende como colección, pero «Actividad completada» es más
  claro para una confirmación. No renombrar el estado interno.
- **Compromiso fijo:** usarlo para recurrencias. Una cita aislada sigue siendo
  «Evento» o su título, sin afirmar que se repite.
- **Período:** necesita inicio y fin porque hoy determina la vigencia de las
  clases. No prometer agenda indefinida mediante un cambio de etiqueta.
- **Lugar:** conservar los títulos y valores escritos por la persona. No
  transformar enlaces de videollamada ni códigos de aula.
- **Tus próximas semanas:** debe respetar el rango que realmente devuelve el
  resumen; no prometer semanas adicionales.

## Excepciones

Conservar literalmente títulos, nombres de materias/proyectos y notas del usuario,
incluido «examen» o «clase» si fueron escritos por él. El modo profesional también
puede organizar formación. No sustituir texto de documentos importados ni alterar
la extracción IA mediante reemplazos de palabras.
No renombrar componentes, enums, claves, campos, rutas o tipos como `materiaId`,
`examen`, `estudio` o `/api/materias`. Los mensajes de error procedentes del
servidor requieren revisión posterior de JP; no prometer su traducción desde esta
propuesta. Mantener los mensajes neutrales de red y autenticación.

## Ejemplos de mensajes propuestos

| Contexto | Texto actual observado | Propuesta profesional |
| --- | --- | --- |
| Día, título | Tus tareas | Tus pendientes |
| Día, vacío | Aún no tienes tareas. | Aún no tienes pendientes. |
| Semana, sugerencia | Sugerir un rato de estudio | Sugerir un bloque de enfoque |
| Semana, acción accesible | Planificar estudio para [título] | Planificar enfoque para [título] |
| Mes, vacío | Sin exámenes ni entregas este día. | Sin fechas importantes ni entregas este día. |
| Mes, resumen | Sin clases | Sin compromisos fijos |
| Perfil, carga | Cargando tu semestre… | Cargando tus próximas semanas… |
| Perfil, vacío | Tus materias aparecerán aquí cuando las registres. | Tus proyectos aparecerán aquí cuando los registres. |
| Perfil, próximo hito | Próximo examen | Próxima fecha importante |
| Planificación, título | Planificar estudio | Planificar enfoque |
| Planificación, vacío | Todavía no hay estudio en tu plan. Toca un espacio libre arriba. | Todavía no hay bloques de enfoque en tu plan. Toca un espacio libre arriba. |
| Período, pregunta | ¿Cuándo termina tu semestre? | ¿Cuándo termina tu período? |
| Captura, confirmación | Semestre [nombre] aplicado a las clases. Se conservaron las fechas que editaste. | Período [nombre] aplicado a los compromisos fijos. Se conservaron las fechas que editaste. |
| Formulario, sin asociación | Sin materia | Sin proyecto asociado |
| Detalle de clase | Aula de este día | Lugar de este día |
| Detalle de clase, advertencia | Si se suspendió, ese rato queda libre para estudiar. | Si se suspendió, ese rato queda libre para un bloque de enfoque. |
| Eliminar, confirmación | Sí, eliminar | Sí, eliminar |

Ejemplos nuevos para Captura IA: «Reunión del proyecto el miércoles a las 10» y
«Enviar la propuesta el viernes». Sustituir los ejemplos académicos del sistema
solo en una implementación futura autorizada, nunca el contenido ingresado.
El texto neutral observado «No se pudo eliminar. Intenta de nuevo.» puede conservarse.

## Pantallas afectadas e inventario revisado

Rutas relativas a `src/`; inspección estática, no validación visual.

| Pantalla | Archivos revisados | Elementos a revisar en implementación futura |
| --- | --- | --- |
| Calendario diario | `components/calendario/AgendaDiaVista.tsx`, `TarjetaTarea.tsx`, `DetalleTarea.tsx` | Títulos, contadores, vacíos, avisos, diálogo y eliminación. |
| Calendario semanal | `components/calendario/AgendaSemanaVista.tsx` | Etiquetas de bloques, horas, sugerencias de estudio y aria-labels. |
| Calendario mensual | `components/calendario/AgendaMesVista.tsx` | Leyendas, hitos, vacíos y resumen de clases. |
| Perfil | `components/dashboard/PerfilVista.tsx`, `components/perfil/RuedaSemestre.tsx` | Semestre, materias, próximo examen, carga, error y vacío. |
| Formularios | `components/formularios/FormularioTarea.tsx` | Tipos, Materia, Sin materia, ayudas y avisos de duplicados. |
| Planificación | `components/plan/PanelPlanEstudio.tsx` | Planificar estudio, leyenda, suma de bloques y estados vacíos. |
| Captura IA | `components/ia/CapturaRapida.tsx`, `TarjetaBorrador.tsx` | Ejemplos, materias, horario, período, revisión y confirmación. |
| Configuración del período | `components/periodos/ConfiguracionPeriodo.tsx` | Preguntas, botones, nombre y confirmación de guardado. |
| Detalles de compromisos | `components/clases/DetalleClase.tsx` | Aula, notas de la materia, No hay clase y advertencias. |

## Decisiones que JP debe confirmar

1. «Proyecto asociado» frente al tipo de tarea «Proyecto».
2. «Fecha importante» y la excepción para exámenes reales, sin cambiar la lógica.
3. «Agenda de compromisos» frente a «Horario de trabajo».
4. Cómo se elige y persiste el modo; fuera del alcance documental.
5. Si el período es obligatorio en profesional y qué rango cubre el perfil.
6. Si «No hay clase» pasará a «Compromiso suspendido»; no confundir con eliminación.
7. Qué textos de errores, importación y resultados IA se adaptarán en otra tarea.

## Recomendaciones de consistencia

En la implementación futura autorizada, revisar juntos título, ayuda, vacío,
plural, confirmación y nombre accesible de cada flujo. Mantener los mismos términos
en Día, Semana y Mes. Usar «pendiente» para la actividad y un verbo específico en
los botones: «Agregar», «Guardar», «Eliminar», «Planificar enfoque».
Resolver primero las ambigüedades con JP. Una tabla de textos por modo puede evitar
divergencias, sin sustituir globalmente cadenas ni modificar contratos internos.
Comprobar manualmente ambos modos con actividades personales, formación y trabajo,
incluidos estados sin datos, errores de red y actividades con hora definida.
