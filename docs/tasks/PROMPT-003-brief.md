# Plan técnico y brief para Codex: SPEC-PROMPT-003

**Estado:** plan aprobado por Claude para construcción
**Especificación:** [SPEC-PROMPT-003](../../specs/prompt-creator/SPEC-PROMPT-003.md) (aprobada por Andrés, sin cambios de alcance)
**Rol:** Codex construye y verifica. Claude revisa el reporte. Andrés acepta producto.

## Lectura obligatoria

1. `AGENTS.md`
2. `specs/prompt-creator/SPEC-PROMPT-003.md` (fuente de verdad; este brief solo la traduce a tareas)
3. `specs/ai/SPEC-AI-001.md` (contrato del análisis, ya implementado)
4. Código a imitar: `src/domain/prompt-analysis.ts`, `src/domain/ports/prompt-analysis-repository.ts`, `src/application/prompt-analysis-service.ts`, `src/infrastructure/composition.ts`, `src/app/prompts/analysis-handlers.ts`, `src/app/prompts/analysis-actions.ts`, `src/app/prompts/[projectId]/analysis-panel.tsx`, `tests/support/*.contract.ts`

## Reglas de este trabajo

- Sigue los patrones existentes: dominio puro, puertos, repositorios Prisma e in-memory con pruebas de contrato compartidas, casos de uso en `src/application`, handlers testeables en `src/app`, composición solo en `src/infrastructure/composition.ts`.
- Sin dependencias nuevas. Si crees que hace falta una, detente y repórtalo.
- Esta función **no llama a ningún proveedor de IA** y no necesita API key.
- No cambies el contrato `PromptAnalysis` ni el flujo de `SPEC-AI-001`.
- Si algo contradice la especificación o exige una decisión de producto o de arquitectura nueva, detente y repórtalo. No improvises.

## Fuera de alcance

Reescritura con IA, técnicas, variantes, marcadores `[DATO: ...]`, criterios de calidad automáticos, exportación, autenticación, re-análisis automático y cualquier cambio de las siete secciones.

## Decisiones técnicas del plan

| # | Decisión | Motivo |
|---|---|---|
| P1 | Ensamblado como función de dominio pura `assembleDraft` en `src/domain/prompt-draft.ts`. | Determinismo y pruebas con ejemplos fijos (301–322). |
| P2 | Decisiones por sección en tabla nueva `prompt_section_decisions`, única por `(analysis_id, section_key)`. | Persistencia y recuperación (305). |
| P3 | Ajuste de extensión en tabla nueva `prompt_draft_settings`, una fila por análisis (`max_words` nullable, `exclude_structured` boolean por defecto `true`). | Es preferencia del borrador, no una versión. |
| P4 | Nuevo origen de versión `guided` (enum `prompt_version_source`) con migración nueva. | Distinguir versiones generadas de ediciones manuales. |
| P5 | Idempotencia y concurrencia por **versión esperada**: `generateDraft` recibe `expectedActiveVersionNumber` y solo crea la versión si es la última existente. La garantía final es la unicidad `(project_id, number)` ya presente. | Doble clic y análisis desactualizado sin depender de la UI (313, 315). |
| P6 | Los límites (4.000 por sección, aviso a 12.000, rango 50–5.000) viven como constantes exportadas del dominio. | Una sola fuente. |

### Reglas de ensamblado (cierran los huecos de la spec)

- Orden fijo: `role, task, audience, context, tone, format, examples`.
- Cada sección incluida: `## <Encabezado>` + línea en blanco + contenido + línea en blanco. El documento termina con un único salto de línea.
- Encabezados `es`: Rol, Tarea, Audiencia, Contexto, Tono, Formato, Ejemplos. `en`: Role, Task, Audience, Context, Tone, Format, Examples. Cualquier otro idioma usa `en`.
- Contenido por estado:
  - `confirmed`: el `text` del análisis, sin cambios.
  - `answered` con texto editado de una sección `complete`: el texto editado.
  - `answered` con opciones y/o texto propio: las opciones seleccionadas en el orden del análisis y la respuesta personalizada al final. Si resultan 2 o más elementos, cada uno va como `- elemento` en su línea; si es uno solo, va como texto plano.
  - `omitted`: no genera nada.
- Extensión (si `max_words` está definido), en el idioma resuelto, como último párrafo de la sección `format`:
  - `es`: `La respuesta no debe superar las {N} palabras.` y, si `exclude_structured`, ` El código, el JSON y las tablas no cuentan para este límite.` en la misma línea.
  - `en`: `The response must not exceed {N} words.` y, si `exclude_structured`, ` Code, JSON and tables do not count toward this limit.`
  - Si `format` está omitida, se crea la sección `format` solo con esas frases. Si no hay extensión, no se añade nada.
- Bloqueo de generación: si las siete secciones están `omitted`, no se genera (312), aunque haya extensión.
- Límite duro: `customText` y `editedText` de hasta 4.000 caracteres. Se cuenta con `[...texto].length` y sin recortar espacios internos.
- Aviso blando: el Markdown completo con más de 12.000 caracteres devuelve `warning: true` en la previsualización.
- Extensión válida: entero entre 50 y 5.000.

## Tareas

Cada tarea termina con pruebas verdes antes de pasar a la siguiente. Haz un commit por tarea.

### T0. Preparación

1. Crea la rama `codex/prompt-003-draft` desde `main` (commit base `33ecdf7`). Si la rama `codex/ai-001-acceptance` tiene trabajo sin commitear, commitéalo allí antes de cambiar.
2. Los cambios de documentación pendientes en el árbol de trabajo (esta spec, este brief, `D-PR-007`, enlaces en `specs/README.md`) deben commitearse **solos** como primer commit de la rama. Confirma con `git status` que no entra `.env` ni `reports/angular-desde-cero-guia.zip`.
3. Comprueba si `SPEC-AI-001` limita el tamaño del texto base antes de enviarlo a Anthropic. **No implementes nada**: solo reporta si existe un tope y, si no, propón uno con su justificación.

### T1. Dominio (301, 304, 309, 310, 311, 312, 317, 318, 319, 320, 321, 322)

Crea `src/domain/prompt-draft.ts` (solo imports relativos del dominio):

- tipos `SectionDecisionState` (`pending | confirmed | answered | omitted`), `SectionDecision`, `ResponseLengthSetting`, constantes de límites;
- validación de una decisión: `answered` exige al menos una opción o texto personalizado no vacío; `confirmed` solo es válido sobre una sección `complete`; opciones seleccionadas deben pertenecer a las del análisis; límite de 4.000 caracteres;
- validación de `ResponseLengthSetting`;
- `assembleDraft(analysis, decisions, settings)` → `{ markdown, warning }`, y error de dominio si todas están omitidas o queda alguna `pending`;
- errores de dominio con mensajes accionables y sin repetir el texto del usuario.

Pruebas unitarias en `tests/unit/domain/prompt-draft.test.ts`, con ejemplos fijos de salida Markdown exacta para `es` y `en`, y una prueba de que el mismo input produce el mismo output.

### T2. Origen `guided` y versión esperada (308, 313, 315)

- Añade `guided` a `PROMPT_VERSION_SOURCES` y al enum de Prisma con una migración nueva (no edites las migraciones existentes).
- Amplía el puerto de proyectos con una operación de creación condicionada a la versión esperada (por ejemplo `appendVersionAfter`) que lance un error de dominio de conflicto si la última versión ya no es la esperada. Impleméntala en Prisma e in-memory y añádela a `tests/support/prompt-project-repository.contract.ts`, incluida una prueba de dos llamadas concurrentes que cree una sola versión.

### T3. Persistencia de decisiones y ajuste (305, 314)

- Modelos `PromptSectionDecision` y `PromptDraftSettings` en `prisma/schema.prisma` y migración nueva, con las claves únicas de P2 y P3 y `onDelete: Restrict`.
- Puerto `src/domain/ports/prompt-draft-repository.ts`, implementación Prisma e in-memory, prueba de contrato compartida en `tests/support/` e integración contra PostgreSQL.
- Guardar una decisión de una sección ya decidida la actualiza. Al guardar, la decisión debe pertenecer al análisis indicado.

### T4. Casos de uso (301, 305–308, 312–315)

Crea `src/application/prompt-draft-service.ts` con: obtener el espacio de decisiones del último análisis (incluye `stale` si el análisis no corresponde a la versión activa), guardar decisión, guardar ajuste de extensión, previsualizar y generar. `generateDraft(projectId, expectedActiveVersionNumber)` ensambla, valida y crea la versión `guided` mediante la operación de T2. Ante un fallo no deja datos parciales. Regístralo en `src/infrastructure/composition.ts`.

### T5. Handlers y acciones (304, 314, 317, 321)

Handlers testeables y acciones de servidor en `src/app/prompts/`, siguiendo el patrón de `analysis-handlers.ts` y `analysis-actions.ts`. Los errores se devuelven como estado accionable y conservan lo escrito.

### T6. Interfaz (301–303, 306–308, 313, 318, 322)

Panel nuevo `src/app/prompts/[projectId]/draft-panel.tsx` integrado en el workspace:

- no se muestra si no hay análisis; indica que primero hay que analizar;
- siete secciones en orden fijo, con su estado y decisión;
- opciones múltiples, respuesta personalizada, omitir, confirmar y editar;
- contador `N de 7 decididas` y `Generar borrador` deshabilitado mientras haya pendientes;
- campo de extensión con el control de exclusión de código, JSON y tablas, y el texto `Los modelos cumplen los límites de palabras de forma aproximada.`;
- vista previa del Markdown con el aviso no bloqueante de 12.000 caracteres;
- confirmación que guarda la versión y la muestra como activa;
- aviso de análisis desactualizado sin permitir generar;
- botón de generar protegido contra doble envío (la garantía real es P5).

Usa el sistema de estilos existente. Los textos visibles van en español.

### T7. Arquitectura y privacidad (316)

- Las pruebas existentes de dependencias de dominio y de presentación deben seguir pasando; amplíalas si hace falta para cubrir los archivos nuevos.
- Añade una prueba de que el flujo completo no importa `src/infrastructure/ai` ni el SDK de Anthropic.
- Revisa que ningún `console.*`, log de error ni mensaje de excepción incluya texto del usuario ni el Markdown generado.

### T8. Verificación manual y evidencia

1. Inserta un análisis persistido mediante un script **temporal que no se commitea**, usando `tests/support/analysis-fixtures.ts` y el repositorio Prisma. No añadas rutas ni endpoints de desarrollo.
2. Recorre en el navegador: decidir las siete secciones, probar el límite de 4.000, fijar extensión de 1000 palabras con y sin la exclusión, previsualizar, generar, recargar y comprobar la versión nueva y la anterior intacta.
3. Comprueba el doble clic y el caso de análisis desactualizado (guardar una versión manual nueva y volver al panel).
4. Documenta en `docs/audit/prompt-draft-validation.md` una tabla `NEXO-PROMPT-301` a `322` con estado (`Comprobado`, `Por verificar` o `Falla`) y evidencia.

No cambies el estado de la especificación a `implementada`: eso lo decide Claude tras revisar y lo acepta Andrés.

## Verificaciones obligatorias

```bash
npm run typecheck
npm test
npm run test:integration
npm run build
git diff --check
```

## Criterio de terminado

- Los 22 criterios `NEXO-PROMPT-301` a `322` tienen estado y evidencia.
- Existe prueba automática para cada criterio que pueda automatizarse, con el ID del criterio en el nombre o en un comentario.
- Las migraciones aplican limpias sobre una base vacía y sobre la actual.
- Ningún secreto, texto de usuario ni Markdown generado aparece en logs, commits ni reportes.
- El diff se limita a lo necesario.

## Reporte final

En tu respuesta, de forma breve:

1. Qué cambió (archivos y motivo, por tarea).
2. Resultado exacto de cada verificación.
3. Trazabilidad: criterio → prueba o evidencia.
4. Resultado de la comprobación del tope de tamaño de T0.3.
5. Qué quedó pendiente o fallando.
6. Decisiones o desviaciones que requieren a Claude o a Andrés.
