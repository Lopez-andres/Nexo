# Orden de construcción para Claude Code: análisis estructurado

> **Histórico.** Este brief conserva el contexto de la construcción original. Desde 2026-11-27 prevalecen los roles y el flujo SDD de `AGENTS.md` y [sdd.md](../workflow/sdd.md): Claude lidera técnicamente y Codex construye.

## Contexto

Codex dirige la arquitectura y revisa el resultado. Claude Code construye. Andrés decide cambios de producto y alcance.

Repositorio: `/Users/andy/Desktop/personal/Nexo`

## Especificaciones aprobadas

Implementa exactamente:

- `specs/ai/SPEC-AI-001.md`
- `specs/prompt-creator/SPEC.md`
- `specs/prompt-creator/SPEC-PROMPT-002.md`
- `docs/architecture/ADR-004-ai-provider.md`

## Lectura obligatoria

1. `AGENTS.md`
2. `CLAUDE.md`
3. `docs/product/context.md`
4. `docs/product/vision.md`
5. `docs/product/prompt-creator-decision-board.md`
6. `docs/audit/prompt-creator.md`
7. `docs/audit/prompt-workspace-validation.md`
8. `specs/ai/SPEC-AI-001.md`
9. `docs/architecture/ADR-004-ai-provider.md`

## Alcance

Construye el análisis inicial del prompt:

- contrato interno `PromptAnalyzer`;
- adaptador Anthropic API en infraestructura;
- configuración segura de `ANTHROPIC_API_KEY` y `ANTHROPIC_MODEL`;
- validador estricto del JSON de siete secciones;
- persistencia del análisis asociado a proyecto y versión;
- acción y UI `Analizar prompt`;
- estados de carga, éxito, error de configuración, error de proveedor y JSON inválido;
- pruebas unitarias, de integración y revisión visual.

## Límites estrictos

No implementes reescritura, técnicas, diagnóstico, variantes, Skills, Informes, autenticación, conexión de API keys por usuario, streaming ni evaluación automática.

No solicites ni expongas cadena de pensamiento. Usa criterios de verificación observables.

No pongas `ANTHROPIC_API_KEY` en el repositorio, capturas, fixtures realistas ni logs. Si no existe una API key local, implementa y prueba el adaptador con mocks; no inventes una ejecución real.

## Flujo obligatorio

1. Inspecciona el código y presenta un plan breve con archivos afectados.
2. Añade primero pruebas de contrato y casos de error.
3. Implementa solo la especificación aprobada.
4. Ejecuta typecheck, unitarias, integración, build y `npm audit` si hay red.
5. Revisa el diff por secretos, logs, dependencia del SDK y separación de capas.
6. Entrega un reporte con comandos exactos, criterios `NEXO-AI-001` a `NEXO-AI-010`, riesgos y pendientes.

Si una decisión necesaria no está cubierta, detén esa parte y repórtala. No amplíes el alcance.
