# Plan técnico y tareas: SPEC-UI-001

**Estado:** aprobado junto con la spec (2026-12-21). Construye Claude.
**Rama:** `feat/single-screen-studio`, desde `feat/skills-creator`.

## Decisiones

- Solo cambia la presentación (`src/app`) y se añade una lectura de proyectos recientes. Dominio, contratos de IA y persistencia no cambian.
- Tokens del artefacto en `globals.css`; los nombres antiguos (`--color-*`) apuntan a los nuevos para no romper estilos existentes. El acento del módulo se fija con `data-mode` en el contenedor de la aplicación.
- Tipografías con `next/font/google` (se sirven desde la propia aplicación).
- El tema se fija antes de pintar con un script en `<head>` que lee `localStorage`; sin preferencia guardada sigue al sistema.
- `AppShell` (cliente) dibuja la barra y ofrece el estado global con un contexto (`useAppStatus`).
- Prompts: `/prompts` es la entrada y `/prompts/[id]` el estudio. `/` y `/prompts/new` redirigen a `/prompts`. El estudio se divide en `studio.tsx` (estado), `sections-pane.tsx`, `result-sheet.tsx`, `prompt-text.tsx` y `studio-parts.tsx`.
- La hoja tiene tres modos: versión, propuesta de Ajuste libre y edición manual.
- `Terminar` encadena tres acciones ya existentes o nuevas: `previewDraftAction` (arma), `improvePromptAction` con `rewrite` (IA, sin guardar) y `confirm` (guarda una versión `guided`).
- `removeSectionsMissingFromDraft` (dominio) quita de la reescritura las secciones omitidas.
- La memoria entre módulos vive en variables de módulo y en `AppShell` (última pantalla de cada módulo).
- Skills reutiliza el mismo esqueleto y estilos.
- Las pruebas E2E fijan `AI_PROVIDER=anthropic` para no usar nunca el Claude Code local.

## Tareas

| Tarea | Criterios | Evidencia |
|---|---|---|
| T1. Tokens, tipografías, tema y barra | 001, 012 | Playwright: barra, módulos y tema recordado |
| T2. Proyectos recientes (servicio, Prisma, memoria) | 003 | Unitarias e integración del repositorio |
| T3. Entrada de Prompts | 002, 003 | Playwright: crear y analizar en un clic |
| T4. Estudio de Prompts | 004 a 010 | Playwright: recolección, propuestas, versiones, copiar y descargar, sin desplazar la página |
| T7. Reescritura al terminar | 007, 013 a 015 | Unitarias del servicio y Playwright |
| T8. Memoria entre módulos | 016 | Playwright |
| T5. Skills en el mismo patrón | 011 | Playwright de SKILL-001 a 011 adaptado |
| T6. Pruebas de arquitectura y documentación | Todos | Suites, build y revisión en navegador con capturas |
