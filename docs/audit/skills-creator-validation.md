# Validación de SPEC-SKILL-001 (Creador de Agent Skills)

**Fecha:** 2026-12-21
**Rama:** `feat/skills-creator`
**Plan:** `docs/tasks/SKILL-001-brief.md`
**Construido por:** Claude (Andrés decidió no delegarlo en Codex)

## Qué se construyó

- `src/domain/skill.ts`: tipos, validación de `name` (patrón y 1–64) y `description` (1–1024), límites de idea (12 000) y sección (4000), y serializador determinista de `SKILL.md`. El frontmatter usa cadenas YAML entre comillas dobles con escape de controles, separadores Unicode, BOM y sustitutos sueltos.
- `src/domain/skill-targets.ts`: Claude Code, Codex, Gemini y Otros, con rutas de usuario y de proyecto.
- `src/domain/skill-analysis.ts` y `src/domain/provider-json.ts`: contratos de la respuesta de IA y lectura de JSON (también en bloque ```` ```json ````). `provider-json.ts` se extrajo de `prompt-improvement.ts` para no duplicarlo.
- `src/application/skill-creator-service.ts`: `analyze` y `generateDescriptionVariants` sobre el puerto `AiProvider`, con esquema JSON y tope de 16 000 tokens.
- `src/app/skills/`: página `/skills`, espacio de trabajo cliente, acciones de servidor, handlers y descarga.
- Portada: el creador de skills deja de estar en "Más adelante" y tiene su enlace.

## Trazabilidad

| Criterio | Evidencia |
|---|---|
| NEXO-SKILL-001 análisis con seis secciones, estado y fuente | `skill-analysis.test.ts`, `skill-creator-service.test.ts`, integración `skill-creator-http.test.ts`, E2E |
| NEXO-SKILL-002 preguntas y opción de omitir sin bloquear | `skill-analysis.test.ts`, E2E (preguntas visibles, seis botones "Omitir", vista previa disponible) |
| NEXO-SKILL-003 sección omitida sin encabezado ni contenido inventado | `skill.test.ts`, E2E |
| NEXO-SKILL-004 `SKILL.md` determinista, frontmatter escapado, orden fijo | `skill.test.ts` (parseo con la biblioteca `yaml` de 10 casos hostiles), E2E (texto exacto) |
| NEXO-SKILL-005 nombre inválido bloquea con error en el campo | `skill.test.ts`, E2E |
| NEXO-SKILL-006 descripción vacía o >1024 bloquea con el límite | `skill.test.ts`, E2E |
| NEXO-SKILL-007 hasta cinco descripciones etiquetadas, sin reemplazo automático | `skill-analysis.test.ts`, servicio, integración, E2E |
| NEXO-SKILL-008 rutas de usuario y de proyecto por destino | `skill.test.ts`, E2E |
| NEXO-SKILL-009 descarga idéntica a la vista previa | E2E (bytes del archivo descargado) |
| NEXO-SKILL-010 error recuperable y borrador conservado | `skill-handlers.test.ts`, integración (500, 401, JSON inválido, `max_tokens`), E2E |
| NEXO-SKILL-011 sin persistencia, sin ejecución, sin datos en logs, nada sin acción | `skills-privacy.test.ts`, `skill-handlers.test.ts`, E2E (sin peticiones POST al escribir; aviso al salir) |

## Verificaciones

- `npm run typecheck`: aprobado.
- `npm run test:coverage`: 35 archivos, 459 pruebas (unitarias e integración con PostgreSQL y el servidor Anthropic falso); mínimos de cobertura cumplidos (líneas totales 62,9 %). Dominio y aplicación del módulo al 100 % de líneas.
- `npx playwright test`: 22 pruebas en Chrome (13 de prompts y 9 de skills), todas aprobadas.
- `npm run build`: aprobado; `/skills` se genera como página estática.
- `git diff --check`: sin problemas.
- SonarQube: 0 bugs, 0 vulnerabilidades, 0 problemas nuevos y 0 % de duplicación. El quality gate falla solo por cobertura de código nuevo (61,6 % frente a 80 %): `skill-workspace.tsx`, `page.tsx`, `actions.ts` y `export.ts` se prueban con Playwright, que no aporta a la cobertura de Vitest.

## Decisiones tomadas al construir

- Un texto de sección que la IA devuelva con más de 4000 caracteres se conserva y la validación avisa, en lugar de descartar el análisis.
- Una sugerencia de nombre o descripción inválida se descarta sin anular el análisis.
- Al reanalizar, las secciones que el usuario escribió u omitió no se reemplazan; el nombre y la descripción solo se rellenan si están vacíos.
- Nueva dependencia de desarrollo `yaml` 2.9.1, solo para comprobar en pruebas que el frontmatter es YAML válido.
- La prueba de arquitectura que limitaba "Analizar" al panel de prompts ahora admite también `src/app/skills/skill-workspace.tsx`, que llama a su propia acción de servidor.

## Prueba con proveedor real (2026-12-22)

Proveedor local Claude Code (ADR-007), app en `localhost:3000`, ideas ficticias.

| Recorrido | Resultado |
|---|---|
| Análisis del ejemplo (destino Claude Code) | Nombre válido, descripción, 5 secciones y 1 pregunta |
| Tres descripciones alternativas | Tres enfoques distintos; la elegida reemplazó la actual |
| Omitir y volver a analizar | La sección omitida siguió fuera y el texto escrito se conservó |
| Idea vaga con tildes (destino Gemini) | Nombre sin tildes, 4 secciones, 2 preguntas y rutas de Gemini |
| Uso del `SKILL.md` de la segunda idea en Claude Code | Reconocido como skill; pidió los datos faltantes sin inventarlos y respondió en la tabla indicada |

Fallo encontrado y corregido: al abrir «Tu idea», la página se desplazaba 378 px en 1280×720 (NEXO-UI-004). Las etiquetas ocultas no quedaban contenidas en el panel con desplazamiento. Prueba añadida en `tests/e2e/skills.spec.ts`.

No se repitió la descarga del archivo (la cubre la prueba de navegador) ni se probó en Codex o Gemini.

## Pendiente

- Aceptación de Andrés sobre los resultados con proveedor real.
- Verificar las rutas de Antigravity CLI, que según la documentación de Gemini sustituyó a Gemini CLI el 2026-06-18.
- Revisión visual de Andrés.
