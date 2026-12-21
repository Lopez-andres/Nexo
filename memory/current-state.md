# Estado operativo actual de Nexo

**Verificado:** 2026-12-14

- Rama de trabajo `codex/next-001`; sin push ni merge.
- La base ejecutable usa Next.js, TypeScript, PostgreSQL y Prisma.
- Creador de prompts: creación/versionado, análisis Anthropic y borrador guiado implementados; copy/download se construyó en esta rama y queda pendiente la aceptación técnica final de Claude.
- Análisis Anthropic cubierto por servidor HTTP falso y PostgreSQL; falta aceptación real con API key y revisión visual completa.
- Creador de Skills está incluido en el producto, pero no está implementado. SPEC-SKILL-001 está aprobada (2026-12-21) y está en construcción por Claude (`docs/tasks/SKILL-001-brief.md`).
- SPEC-PROMPT-005 y SPEC-EVAL-001 son propuestas con preguntas abiertas.
- ADR-006 es un borrador de opciones; no hay decisión sobre conexiones por usuario ni almacén de secretos.
- Creador de informes está excluido y SPEC-REPORT-001 está `superseded`.
- No hay autenticación; el workspace usa propietario local provisional y no debe exponerse públicamente.
- Verificaciones de esta sesión: typecheck, 243 unitarias, 50 integración contra PostgreSQL y build aprobados.

Fuentes de verdad: `docs/product/context.md`, `docs/audit/repo-audit-2026-12.md`, `specs/README.md` y las especificaciones enlazadas. Esta memoria es solo un índice breve y puede quedarse desactualizada.
