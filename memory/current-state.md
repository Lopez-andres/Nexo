# Estado operativo actual de Nexo

**Verificado:** 2026-12-21

- PR #1 (`feat/prompt-export-and-improvements`) abierto y sin fusionar: exportación, mejoras de prompts (SPEC-PROMPT-005), revisión técnica, SonarQube y pruebas Playwright.
- Rama `feat/skills-creator`, creada desde la del PR #1: Creador de Agent Skills (SPEC-SKILL-001) implementado por Claude; sin push.
- La base ejecutable usa Next.js, TypeScript, PostgreSQL y Prisma.
- Creador de prompts: creación y versionado, análisis Anthropic, borrador guiado, exportación y mejoras implementados.
- Creador de skills: de una idea a un `SKILL.md` descargable para Claude Code, Codex, Gemini u otros; sin persistencia.
- Toda la IA está probada con un servidor Anthropic falso; falta la aceptación con API key real (SPEC-AI-001, SPEC-PROMPT-005 y SPEC-SKILL-001).
- SPEC-EVAL-001 es una propuesta con preguntas abiertas.
- ADR-003 (autenticación), ADR-005 (despliegue) y ADR-006 (conexiones de proveedor) siguen sin decidir.
- Creador de informes está excluido y SPEC-REPORT-001 está `superseded`.
- No hay autenticación; el workspace usa propietario local provisional y no debe exponerse públicamente.
- Verificaciones del 2026-12-21 en `feat/skills-creator`: typecheck, 459 pruebas unitarias y de integración, 22 de Playwright y build aprobados.

Fuentes de verdad: `docs/product/context.md`, `docs/audit/repo-audit-2026-12.md`, `specs/README.md` y las especificaciones enlazadas. Esta memoria es solo un índice breve y puede quedarse desactualizada.
