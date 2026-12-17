# Estado de configuración de Orbit para JP

Fecha de entrega: **16/12/2026**, zona America/La_Paz.
Rama: **config/orbit-supabase-docs**.
Base: **8d6b34c4e1988795deb42176a69f479059f4b388** (`origin/main` después de fetch).

## Alcance y evidencia

El working tree inicial estaba limpio en `frontend/orbit-ui` (`30d5c85`).
Se ejecutó `git fetch origin`, se verificó `origin/main` y se comprobó que la
rama solicitada no existía localmente ni en origin antes de crearla.
No se descartaron cambios, no se usó stash ni se modificaron las ramas protegidas.

La búsqueda de conexiones disponibles encontró el plugin Supabase en el directorio,
pero **no instalado**. No existe en esta sesión una conexión autorizada al proyecto
que permita inspeccionar su panel. No se leyeron archivos de entorno ni credenciales.
No se cambió ningún ajuste externo, no se ejecutó SQL y no se envió correo.
La documentación pública de Supabase se consultó para preparar los pasos; no
constituye evidencia del estado del proyecto.

## Archivos creados

- `docs/correos/confirmar-cuenta.html`
- `docs/feriados-bolivia.json`
- `docs/vocabulario-profesional.md`
- `docs/ESTADO_CONFIGURACION_2026-12-16.md` (este informe, con instrucciones y SQL).

Solo documentación. Sin cambios en producción, frontend, backend, Prisma,
dependencias, contratos, autenticación ni archivos de entorno. Sin migraciones.

## Estado por tarea

| Elemento | Estado real | Pendiente |
| --- | --- | --- |
| SMTP Gmail | Pendiente; configuración actual no inspeccionada | Revisar panel, acordar Gmail, guardar ajustes y verificar recepción. |
| Correo de prueba | Pendiente; no enviado | Aprobar destinatario y envío, confirmar recepción. |
| Confirm email | No verificado; no modificado | JP debe consultar su estado sin cambiarlo. |
| Site URL y Redirect URLs | Pendientes; valores actuales no leídos | Confirmar proyecto Vercel, aprobar producción, guardar y releer. |
| Plantilla HTML | Preparada y validada estáticamente; no activada por esta intervención | JP debe confirmar la ruta desplegada y realizar pruebas en clientes de correo. |
| Bucket avatares | Pendiente; existencia no verificada | Inspección previa, aprobación explícita y ejecución manual del SQL revisado. |
| Políticas Storage | Propuesta revisada; no verificada en servidor | Auditar políticas previas y probar aislamiento entre usuarios. |
| Feriados | JSON revisado y validado; calendario base provisional | Confirmar calendario oficial 2027, traslados y disposiciones extraordinarias. |
| Vocabulario profesional | Documento preparado | JP debe resolver las ambigüedades antes de implementar. |

## Tarea 1: SMTP de Gmail, procedimiento manual

1. Abrir el proyecto correcto de Supabase y revisar **Authentication → Emails →
   SMTP Settings**. Registrar los valores no sensibles actuales antes de cambiarlos.
   No sobrescribir un proveedor existente sin revisarlo y aprobar la modificación.
2. Confirmar con JP el Gmail dedicado a Orbit. No se proporcionó una dirección
   acordada; no se inventa ni se registra una cuenta personal.
3. En esa cuenta Google, ir a **Cuenta de Google → Seguridad → Verificación en dos
   pasos** y completar su activación. Luego abrir
   [Contraseñas de aplicación](https://myaccount.google.com/apppasswords) y crear una
   llamada **Orbit Supabase**. Si no aparece la opción, revisar las restricciones
   de la cuenta con la [ayuda oficial de Google](https://support.google.com/accounts/answer/185833?hl=es).
4. El usuario debe introducir la contraseña de aplicación de 16 caracteres
   **únicamente en el campo seguro de Supabase**. No compartirla por chat, copiarla
   al repositorio ni mostrarla en capturas o logs. El agente no debe leerla.
5. Después de revisar y aprobar los ajustes, habilitar **Enable custom SMTP**:

   | Campo | Valor solicitado |
   | --- | --- |
   | Sender email | Gmail dedicado acordado con JP |
   | Sender name | Orbit |
   | Host | smtp.gmail.com |
   | Port | 465 |
   | Username | Gmail completo acordado con JP |
   | Password | Introducida directamente por el usuario en Supabase |
   | Minimum interval per user | 60 segundos |
   | Rate limit de correos | 30 por hora, si el panel lo permite |

6. Guardar y volver a abrir el panel para comprobar la persistencia de los campos
   no sensibles y del estado habilitado, sin revelar el campo de contraseña.
   Revisar **Authentication → Rate Limits** y registrar el valor efectivo; no
   confundir 60 segundos por usuario con el límite total de 30 correos por hora.
7. Consultar **Authentication → Sign In / Providers → Email → Confirm email**.
   Registrar Activado o Desactivado cuando se observe. Hasta entonces:
   **No verificado**. No cambiar el ajuste; JP decidirá cuándo hacerlo.

### Prueba pendiente y tratamiento de errores

Solicitar aprobación explícita para enviar una invitación y confirmar un
destinatario autorizado que no pertenezca al equipo de Supabase. Luego usar
**Authentication → Users → Add user → Send invitation**. Registrar hora, resultado
del panel y confirmación del destinatario sin guardar su dirección en Git.
Solo marcar SMTP probado cuando el destinatario confirme recepción (revisar spam).
La invitación prueba entrega SMTP; no verifica la plantilla de confirmación de alta.

Si falla, anotar solo código y mensaje sanitizado, revisar host, puerto, límite y
que el usuario haya ingresado la contraseña sin espacios. No revelar su valor.
La [documentación SMTP de Supabase](https://supabase.com/docs/guides/auth/auth-smtp)
explica los requisitos del proveedor y sus límites; el límite efectivo de este
proyecto sigue pendiente de inspección.

## Tarea 2: URLs de Supabase

El dominio solicitado aparece en `src/lib/avisos/enviar.ts` como contacto VAPID
predeterminado. Esa referencia no demuestra que el despliegue corresponda al
proyecto real. La consulta web al dominio no pudo acceder a la página; no se
confirmó ni disponibilidad ni pertenencia.

1. En el panel de Vercel, confirmar que el dominio de producción está asignado al
   proyecto vinculado a `Jpmaiz/Orbit_calendario_inteligente`. Revisar el despliegue
   vigente y abrir el sitio. Una página accesible por sí sola no prueba la asociación.
2. En **Supabase → Authentication → URL Configuration**, inspeccionar Site URL y
   todas las Redirect URLs actuales, conservando las necesarias.
3. Preparar este cambio y **solicitar aprobación antes de modificar producción**:

   - Site URL: `https://orbit-calendario-inteligente.vercel.app`
   - Redirect URL adicional: `https://orbit-calendario-inteligente.vercel.app/**`
   - Redirect URL adicional: `http://localhost:3000/**`

4. Guardar solo los cambios aprobados y volver a leer el panel. Registrar el
   resultado sin secretos. No eliminar URLs anteriores necesarias.

Los comodines solicitados se documentan en
[Redirect URLs de Supabase](https://supabase.com/docs/guides/auth/redirect-urls).
El patrón de producción es amplio; JP debe revisar si quiere restringirlo a rutas
concretas en una tarea posterior. No se cambió aquí el patrón pedido.

## Tarea 3: plantilla de confirmación

Asunto: **Confirma tu cuenta de Orbit**.
Archivo preparado con tablas de presentación, fuente de sistema, estilos inline,
verde petróleo, menta, marfil y blanco, sin JavaScript ni recursos remotos.

Se analizaron ambos enlaces como XML y se verificó que, al decodificar `&amp;`,
el atributo href sea exactamente:

```text
{{ .SiteURL }}/api/auth/confirmar?token_hash={{ .TokenHash }}&type=email
```

Variables, ruta y parámetros intactos. Estructura bien formada; botón con texto
descriptivo y enlace alternativo. Contenedor fluido y máximo de 560 px, texto de
16 px y botón de al menos 56 px de alto por diseño. No se comprobó su renderizado real en
Gmail, Outlook ni móvil: queda pendiente la prueba visual y de entrega.

**No activar ahora.** La ruta `/api/auth/confirmar` no existe en el árbol de la
base revisada. JP debe confirmar que esté desplegada y operativa antes de aprobar
la activación en **Authentication → Emails → Templates → Confirm signup**.
Una respuesta de red aislada no sustituye una prueba completa de confirmación.

## Tarea 4: avatares, SQL propuesto sin ejecutar

Bucket solicitado: `avatares`, público, **2097152 bytes (2 MiB)**, formatos
`image/jpeg`, `image/png`, `image/webp`.

Estructura: `avatares/<id-del-usuario>/archivo.jpg`.
En `storage.objects`, `bucket_id` vale `avatares` y `name` es
`<id-del-usuario>/archivo.jpg`, sin repetir el bucket dentro de name.

### Acceso público y revisión de seguridad

Cualquiera con la URL pública podrá descargar una foto. SELECT limitada al primer
directorio del usuario restringe consultas/listados y apoya operaciones de Storage;
**no convierte en privadas las descargas por URL pública**. Es coherente con fotos
públicas solo si JP acepta esa exposición. No agregar SELECT global al bucket.
Véanse [buckets públicos](https://supabase.com/docs/guides/storage/buckets/fundamentals)
y [control de acceso](https://supabase.com/docs/guides/storage/security/access-control).

Las políticas permisivas existentes pueden ampliar acceso porque se combinan con
OR. Hay que revisar todas las de `storage.objects`, incluso políticas generales
sin el nombre del bucket. No basta comprobar cuatro nombres. No eliminar ni
reemplazar automáticamente ninguna política.

### Inspección previa propuesta

Desde **Supabase → SQL Editor**, seleccionar el proyecto correcto, revisar el
siguiente bloque y pedir aprobación antes de ejecutar cualquier SQL.
Estas consultas no se ejecutaron en esta sesión.

```sql
select id, name, public, file_size_limit, allowed_mime_types
from storage.buckets
where id = 'avatares' or name = 'avatares';

-- Revisar todas las políticas, incluidas las generales para public o anon.
select policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
order by policyname;

-- Los nombres son únicos por tabla: esta consulta detecta colisiones esperadas.
select policyname, cmd
from pg_policies
where schemaname = 'storage' and tablename = 'objects'
  and policyname in (
    'avatares: ver la propia',
    'avatares: subir la propia',
    'avatares: cambiar la propia',
    'avatares: borrar la propia'
  );
```

Si ya hay bucket o políticas, comparar valores, roles, condiciones y operaciones.
Detenerse ante discrepancias, colisiones de nombre o políticas que permitan acceso
ajeno. Presentar a JP el resultado antes de proponer cambios adicionales.

### Creación revisada, pendiente de aprobación explícita

Solo ejecutar después de inspeccionar y aprobar. No es una migración de la app.
El bloque se detiene si el bucket existente difiere o cualquiera de las cuatro
políticas ya existe; así no sobrescribe ni asume que una política previa es correcta.
Si todo coincide y ya existen políticas, no volver a crear: pasar a verificación.
Ante error, ejecutar ROLLBACK antes de otra operación en esa sesión.

```sql
begin;

do $orbit$
begin
  if exists (
    select 1 from storage.buckets
    where (id = 'avatares' or name = 'avatares')
      and (
        id is distinct from 'avatares'
        or name is distinct from 'avatares'
        or public is distinct from true
        or file_size_limit is distinct from 2097152
        or allowed_mime_types is null
        or not (
          allowed_mime_types @> array['image/jpeg','image/png','image/webp']::text[]
          and allowed_mime_types <@ array['image/jpeg','image/png','image/webp']::text[]
        )
      )
  ) then
    raise exception 'Bucket existente diferente: revisar manualmente con JP';
  end if;

  if exists (
    select 1 from pg_policies
    where schemaname = 'storage' and tablename = 'objects'
      and policyname in (
        'avatares: ver la propia', 'avatares: subir la propia',
        'avatares: cambiar la propia', 'avatares: borrar la propia'
      )
  ) then
    raise exception 'Politicas existentes: revisar definiciones antes de continuar';
  end if;
end;
$orbit$;

insert into storage.buckets
  (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatares', 'avatares', true, 2097152,
  array['image/jpeg','image/png','image/webp']
)
on conflict (id) do nothing;

create policy "avatares: ver la propia"
on storage.objects for select to authenticated
using (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "avatares: subir la propia"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "avatares: cambiar la propia"
on storage.objects for update to authenticated
using (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
)
with check (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

create policy "avatares: borrar la propia"
on storage.objects for delete to authenticated
using (
  bucket_id = 'avatares'
  and (storage.foldername(name))[1] = (select auth.uid()::text)
);

commit;
```

Se conservan las restricciones de JP por primer directorio. UPDATE incluye
WITH CHECK explícito para exigir que la fila resultante siga en el bucket y
directorio propios, además de verificar la fila anterior con USING.
El script no audita automáticamente el efecto de otras políticas ni se presenta
como SQL probado en PostgreSQL: solo se revisó estáticamente.

### Verificación manual posterior pendiente

Volver a ejecutar las consultas de inspección con aprobación, contrastar el bucket,
tamaño, MIME y cuatro definiciones en el panel. Confirmar ausencia de errores.
Con dos cuentas de prueba autorizadas y archivos sintéticos, comprobar que cada
una puede subir, consultar/listar, actualizar y borrar en su directorio; que no
puede escribir, listar ni borrar en el ajeno; y que UPDATE/move no permite mover
un objeto a otro bucket/directorio. Probar JPEG, PNG y WebP, rechazo de un tipo
no permitido y de un archivo mayor de 2097152 bytes, incluida sobrescritura si
se utiliza upsert. El límite no garantiza por sí solo el contenido real del archivo.

Sin autenticación, la descarga pública por URL debe ser posible, pero la escritura
y el listado ajeno deben rechazarse. No utilizar claves privilegiadas para probar
RLS: las omiten. No se utilizaron claves service_role en esta intervención.

## Tarea 5: feriados revisados y límites de confirmación

El JSON conserva las **13 entradas de JP** y exactamente `fecha`, `nombre`,
`alcance`, incluido el 25/12/2026 y Cochabamba. No es un calendario completo de
los nueve departamentos. Cochabamba aplica solo a su jurisdicción; no tratarlo
como nacional al calcular plazos.

### Fuentes oficiales consultadas al 16/12/2026

- [Gaceta: DS 2750, 01/05/2016](https://gacetaoficialdebolivia.gob.bo/normas/verGratis_gob/153653).
  Sustenta los feriados nacionales recurrentes de la lista, incluidos Carnaval,
  Viernes Santo, Corpus Christi, Trabajo y Navidad. Es el texto original: las
  reglas de traslado deben leerse con sus modificaciones, no como texto consolidado.
- [Gaceta: edición 1675NEC, DS 5019, 13/09/2023](https://www.gacetaoficialdebolivia.gob.bo/edicions/view/1675NEC).
  El índice oficial identifica modificaciones a los artículos 1, 2.g y 3 del
  DS 2750. Se verificó el índice de búsqueda; el acceso directo al texto completo
  no fue exitoso. No se da por revisada aquí toda su redacción consolidada.
- [Gaceta: Ley 274, 10/09/2012](https://gacetaoficialdebolivia.gob.bo/normas/descargarPdf/140929).
  Reconoce el 1 de mayo y prevé compensación al siguiente día hábil si coincide
  con día no hábil. Su aplicación al sábado de 2027 requiere confirmación oficial
  para el calendario operativo de Orbit.
- [Gaceta: DS 5521, 13/01/2026](https://www.gacetaoficialdebolivia.gob.bo/normas/verGratis_gob/281038).
  Sus feriados adicionales y traslados se limitan a la gestión 2026. No se copiaron
  a 2027 ni se convirtió el Día de la Integración en descanso laboral.
- [Ministerio de Trabajo: comunicado Cochabamba 2026](https://mintrabajo.gob.bo/wp-content/uploads/2026/09/110926-COMUNICADO-COCHABAMBA.pdf).
  Confirma el 14 de septiembre en el departamento y cita el Decreto Ley 7317
  de 1965. No constituye un anuncio específico de 2027.
- [Ministerio de Trabajo: comunicado DGTHSO 026/2026](https://mintrabajo.gob.bo/wp-content/uploads/2026/05/COMUNICADO-DGTHSO-026-2026.pdf).
  Ejemplo oficial de aplicación de las excepciones de 2026 a Corpus Christi.
  No se extrapola el día adicional a 2027.
- [Ministerio de Trabajo: comunicado DGTHSO 029/2026](https://mintrabajo.gob.bo/wp-content/uploads/2026/06/COMUNICADO-DGTHSO-029-2026.pdf).
  Usa la denominación Año Nuevo Andino Amazónico Chaqueño y aplica el traslado
  específico de 2026; no se trasladó el 21 de junio de 2027.

### Resultado por fecha y comprobación de móviles

| Fechas conservadas | Resultado de revisión |
| --- | --- |
| 25/12/2026 | Navidad en el calendario del DS 5521; no se revisó un eventual comunicado de diciembre posterior. |
| 01/01, 22/01, 06/08 de 2027 | Fechas recurrentes en la norma base; sin traslado especial 2027 confirmado. |
| 08/02 y 09/02/2027 | Lunes y martes de Carnaval derivados de Pascua; pendiente contrastar calendario oficial boliviano 2027. |
| 26/03/2027 | Viernes Santo derivado de Pascua; pendiente contrastar publicación boliviana 2027. |
| 27/05/2027 | Corpus Christi, jueves a los 60 días de Pascua; pendiente publicación boliviana 2027. |
| 01/05/2027 | Sábado comprobado. Se mantiene la fecha original; falta confirmar compensación operativa conforme a Ley 274. No se agregó el 03/05. |
| 21/06/2027 | Lunes comprobado; se conserva. El traslado extraordinario de 2026 no se aplica. |
| 14/09/2027 | Martes; alcance Cochabamba. Base departamental respaldada por el comunicado 2026; falta revisar comunicado 2027 y eventuales excepciones. |
| 02/11/2027 | Fecha nacional en DS 2750. Se conserva el nombre «Todos Santos» de JP; la norma dice «Día de Todos los Difuntos». |
| 25/12/2027 | Sábado comprobado. Sin traslado específico confirmado; no se agregó el 27/12. |

Se calculó independientemente la Pascua gregoriana con el algoritmo de
Meeus/Jones/Butcher: **28/03/2027**. Desplazamientos comprobados: -48 y -47 días
(Carnaval), -2 (Viernes Santo), +60 (Corpus Christi).
Esto verifica el cálculo de fechas, **no una aprobación administrativa de 2027**.
Como contraste eclesiástico se consultó el
[calendario de la Catedral de Pescia para 2027](https://www.cattedralepescia.it/Feste-mobili.asp?a=2027),
que muestra Pascua y Corpus en esas fechas; no es fuente gubernamental boliviana.

No se localizó en las búsquedas oficiales realizadas una disposición específica
2027 que ordene trasladar mayo o Navidad o agregar otros descansos.
No encontrar una norma no demuestra su inexistencia. Hay que volver a revisar
Gaceta y comunicados del Ministerio antes de usar el JSON en cómputos definitivos.
No se aplicó traslado automático al lunes.

Pendiente revisar la versión consolidada del artículo 3 del DS 2750 y sus
modificaciones posteriores. Una referencia secundaria a DS 5483 apareció durante
la investigación, pero no se logró verificar su texto en fuente oficial y no se
usa para resolver traslados. No se presupone que una regla histórica sobre
domingos se extienda a sábados. Ninguna fecha nacional incluida de 2027 cae domingo.

Se conservaron los nombres base por compatibilidad con JP. Debe confirmar la
actualización de «Año Nuevo Andino Amazónico» a la denominación oficial que incluye
«Chaqueño», y de «Todos Santos» a «Día de Todos los Difuntos». No se agregaron
propiedades para expresar incertidumbre; estas reservas quedan en este informe.

## Tarea 6: vocabulario

Documento preparado tras inspección de Día, Semana, Mes, Perfil, formularios,
planificación, Captura IA, período y detalle de clases. Incluye tabla completa,
justificaciones, excepciones, ejemplos, vacíos, avisos, confirmaciones y archivos.
No se implementó ningún reemplazo.

JP debe confirmar especialmente «Proyecto asociado» frente al tipo Proyecto,
«Fecha importante» frente a exámenes con duración, y «Agenda de compromisos».
También debe decidir cómo funcionará el período profesional antes de cambiar
etiquetas que hoy describen una vigencia académica real.

## Validaciones realizadas y límites

- HTML analizado con el lector XML de .NET: estructura bien formada, ambos href
  interpretados exactamente como el contrato, sin scripts, estilos externos,
  imágenes ni manejadores de eventos inline. Revisión estática de etiquetas,
  estilos inline, idioma, jerarquía, botón y diseño fluido. No se usó un validador
  normativo HTML5 ni se hicieron pruebas reales de clientes de correo.
- JSON analizado con Node sin instalar dependencias: 13 entradas; claves exactas;
  fechas ISO con comprobación de calendario; orden estricto; sin duplicados;
  alcances nacionales y Cochabamba; cálculo independiente de fechas móviles;
  sábado comprobado para Trabajo y Navidad 2027.
- Vocabulario contrastado con textos existentes y separación entre propuestas
  visibles y nombres internos. No se probaron pantallas en ejecución.
- `git diff --cached --check` ejecutado antes de cada commit; revisión del diff
  preparado y un único archivo añadido explícitamente por tarea.
- Control ejecutado antes de confirmar el informe: `git status`, `git diff --check`,
  `git diff 8d6b34c..HEAD --check`, `git log -5 --oneline` y listado de archivos
  por commit: sin errores de whitespace, tres commits de un archivo cada uno y
  las cuatro ramas protegidas conservan sus SHA iniciales. Falta únicamente
  confirmar este informe; la comprobación posterior de los cuatro commits y
  del working tree limpio se entrega en chat.
- Revisión de los documentos nuevos para detectar credenciales, tokens reales,
  claves privadas, datos personales o archivos de entorno. Las variables de
  plantilla y los identificadores SQL son ejemplos, no credenciales.
- No se ejecutó build de producción ni migraciones; no cambió código ejecutable.
  No se validó SQL contra servidor ni ninguna configuración del proyecto Supabase.

## Commits locales

| Orden | SHA corto | Mensaje | Único archivo |
| --- | --- | --- | --- |
| 1 | `0b2f2db` | docs: preparar correo de confirmacion Orbit | docs/correos/confirmar-cuenta.html |
| 2 | `121ecca` | docs: agregar feriados de Bolivia 2027 | docs/feriados-bolivia.json |
| 3 | `89fa79c` | docs: definir vocabulario del modo profesional | docs/vocabulario-profesional.md |
| 4 | Consultar `git log -1 --oneline` tras el commit | docs: documentar estado de configuracion Orbit | docs/ESTADO_CONFIGURACION_2026-12-16.md |

El SHA del cuarto commit se comunica al finalizar: un commit no puede contener
su propio SHA de forma autorreferencial. No se necesitan commits vacíos para SMTP,
URLs o bucket, pues no se hicieron cambios externos.

## Riesgos y acciones humanas pendientes

1. Confirmar proyecto Supabase y dominio Vercel antes de cambiar producción.
2. Acordar Gmail con JP; activar dos pasos y escribir la contraseña solo en Supabase.
3. Revisar configuración actual, aprobar cambios y probar recepción SMTP.
4. Leer Confirm email sin cambiarlo.
5. Aprobar y guardar URLs, conservar las necesarias y comprobar persistencia.
6. Confirmar despliegue de la ruta antes de activar la plantilla y probarla.
7. Aceptar fotos públicas, revisar políticas existentes, aprobar SQL y probar RLS
   con cuentas autorizadas antes de dar Storage por listo.
8. Actualizar feriados desde publicaciones oficiales 2027. El archivo provisional
   no debe presentarse como calendario definitivo para plazos legales.
9. Confirmar vocabulario y sus ambigüedades; autorizar su implementación por separado.

No hubo push, Pull Request ni merge. Al finalizar se debe permanecer en
`config/orbit-supabase-docs` con working tree limpio.

## Checklist de entrega

- [ ] SMTP probado y correo recibido.
- [ ] Estado de Confirm email verificado.
- [ ] URLs configuradas.
- [x] Plantilla lista, pero no activada por esta intervención.
- [ ] Bucket avatares creado y políticas verificadas.
- [x] Feriados de Bolivia revisados (base provisional; reservas anteriores).
- [x] Vocabulario profesional preparado.
- [x] Informe para JP creado.
- [x] Tres commits locales creados; cuarto corresponde a este informe y se verifica al finalizar.
- [x] Sin push.
