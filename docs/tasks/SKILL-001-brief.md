# Plan técnico y tareas: SPEC-SKILL-001 (Creador de Agent Skills)

**Estado:** aprobado por Andrés junto con la especificación (2026-12-21)
**Especificación:** `specs/skills-creator/SPEC.md` (v0.3)
**Rama:** `feat/skills-creator`, creada desde `feat/prompt-export-and-improvements` (PR #1 aún sin fusionar)

## Decisiones de implementación

- **Sin persistencia.** El borrador vive en estado React de la página. No hay tablas, migraciones, repositorios ni almacenamiento local. Nada del módulo importa `src/infrastructure/persistence`.
- **Dominio puro** en `src/domain/skill.ts`: tipos (`SkillTarget`, `SkillSectionKey`, `SkillSectionStatus`, `SkillDraft`), validación de `name` (`^[a-z0-9]+(?:-[a-z0-9]+)*$`, 1–64) y `description` (1–1024), y serializador determinista de `SKILL.md`.
- **YAML seguro.** `name` se escribe tal cual porque ya está validado. `description` se escribe con `JSON.stringify`, que produce un escalar YAML entre comillas dobles válido. Solo se escriben los encabezados de secciones con contenido, en el orden fijo de la spec.
- **Destinos** en `src/domain/skill-targets.ts`: Claude Code, Codex, Gemini y Otros, con las rutas de usuario y de proyecto de la tabla de la spec. Las rutas de Antigravity CLI no se inventan: se muestran las de Gemini CLI documentadas.
- **IA.** `src/application/skill-creator-service.ts` usa el puerto `AiProvider` con `responseSchema` y `maxOutputTokens`, igual que `prompt-improvement-service.ts`. Dos operaciones: `analyze(idea, target)` y `generateDescriptionVariants(draft, count ≤ 5)`. Tope de salida: 16 000 tokens, porque el pensamiento del modelo cuenta dentro de `max_tokens`.
- **Contratos de IA** en `src/domain/skill-analysis.ts`: el análisis devuelve las seis secciones (`provided | inferred | missing`, texto, pregunta) y un `name`/`description` sugeridos. Un `name` o `description` sugerido inválido se descarta, no anula el análisis. Las variantes son de 1 a 5, únicas y de ≤1024 caracteres.
- **Límites de entrada:** idea de 1–12 000 caracteres; cada sección ≤4 000 caracteres, como las secciones de Prompts.
- **Interfaz** en `src/app/skills/`: `page.tsx`, `skill-workspace.tsx` (cliente), `actions.ts` (`"use server"`), `handlers.ts` (validación de entradas no confiables y traducción de errores, comprobable sin Next) y `export.ts` (descarga `SKILL.md`, `text/markdown;charset=utf-8`).
- **Aviso al salir:** `beforeunload` activo solo si el borrador cambió después de la última descarga.
- **Inicio:** el Creador de Agent Skills sale de "Más adelante" y se enlaza desde la portada.
- **Privacidad:** los registros solo llevan el tipo de error; nunca la idea, las secciones ni la respuesta del proveedor.
- **Pruebas:** el servidor Anthropic falso existente (`tests/support/fake-anthropic-server.ts`) para integración y Playwright. Ninguna llamada a Anthropic real.

## Tareas trazables

| Tarea | Criterios | Trabajo | Evidencia |
|---|---|---|---|
| T1. Dominio y serializador | 003, 004, 005, 006, 009 | Tipos, validación de `name` y `description`, serializador determinista, omisión de encabezados vacíos | Unitarias: patrón y límites; comillas, dos puntos, `#`, `---`, saltos de línea, Unicode y texto que parezca frontmatter; mismo borrador produce el mismo texto |
| T2. Destinos | 008 | Constante con las cuatro rutas por destino | Unitarias de las rutas con `<name>` sustituido |
| T3. Contratos de IA | 001, 002, 007, 010 | Validadores del análisis y de las variantes | Unitarias: respuesta válida, JSON en bloque de código, sugerencias inválidas descartadas, más de cinco variantes rechazadas |
| T4. Servicio de aplicación | 001, 002, 007, 010, 011 | `analyze` y `generateDescriptionVariants` sobre `AiProvider`, con esquemas y tope de tokens | Unitarias con proveedor falso: esquema enviado, tope, errores normalizados, nada persistido |
| T5. Acciones de servidor | 001, 007, 010, 011 | Validar idea, destino, borrador y número de variantes; mensajes recuperables | Unitarias de handlers: entradas inválidas, errores del proveedor, éxito |
| T6. Interfaz `/skills` | 001–010 | Idea y destino; analizar; seis secciones con estado y fuente; responder, editar u omitir; vista previa con errores y advertencias; variantes y selección; ruta de instalación; descarga; aviso al salir; enlace en la portada | Playwright (T7) y verificación manual en navegador |
| T7. Pruebas de integración y de interfaz | Todos, en especial 011 | Integración HTTP con el servidor falso; `tests/e2e/skills.spec.ts`; prueba de arquitectura: el módulo no importa persistencia | `npm run test:coverage` con los mínimos vigentes y `npm run test:e2e` |
| T8. Auditoría y documentación | Todos | `docs/audit/skills-creator-validation.md` con evidencia por criterio; actualizar `docs/testing/estrategia-de-pruebas.md` y `memory/current-state.md`; estado de la spec a "implementada" | Revisión de Claude |

Recorridos mínimos de Playwright: analizar con el proveedor falso; omitir una sección y comprobar que su encabezado no aparece; `name` inválido bloquea la descarga; elegir una variante; cambiar de destino cambia la ruta mostrada; el archivo descargado coincide exactamente con la vista previa; aviso al salir con cambios sin descargar.

## Verificaciones

1. `npm run typecheck`
2. `docker compose up -d --wait db`
3. `npm run test:coverage`: unitarias e integración, con los mínimos de cobertura.
4. `npm run test:e2e`
5. `npm run build`
6. `git diff --check` y revisión de seguridad, privacidad y mantenibilidad.

## Reglas

- Primer commit: los documentos de la spec aprobada que ya están modificados en el árbol de trabajo (`specs/skills-creator/SPEC.md`, `specs/README.md`, `memory/open-questions.md`, `memory/current-state.md` y este archivo).
- Commits pequeños con prefijo (`feat:`, `test:`, `docs:`) y sin firmas de IA (sin `Co-Authored-By` ni "Generated with"). No cambies el autor ni el correo configurados.
- Nunca `git add .`: añade archivos concretos. Nunca subas `.env`, `reports/` ni `Icon`.
- No añadas dependencias de ejecución ni cambies el esquema de la base. No hagas push ni merge.
- Si algo de la spec es ambiguo o contradictorio, detente y repórtalo en vez de decidir.

## Entrega esperada

Informe con: commits creados, criterio → prueba que lo cubre, resultados de cada verificación (con números), qué no se pudo verificar y decisiones que necesiten a Andrés.
