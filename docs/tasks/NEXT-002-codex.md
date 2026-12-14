# NEXT-002: remates de la revisión y SPEC-PROMPT-005

**Rol:** Codex construye y verifica. Claude revisa. Andrés decide.
**Rama:** `codex/next-002`, creada desde `codex/next-001`. Commits sí; sin push ni merge.
**Reglas:** las de `NEXT-001-codex-sesion-larga.md`.
**Commits sin firmas de IA:** sin `Co-Authored-By` ni "Generated with". No cambies el autor ni el correo configurados en el repositorio.

## Resultado de la revisión de NEXT-001 (2026-12-14)

- typecheck, 243 unitarias, 50 integración y build: aprobados.
- `NEXO-PROMPT-401`, `402`, `404`, `406`, `407` y `408` comprobados en navegador, con portapapeles y descarga interceptados (no se inspeccionó el portapapeles del sistema ni el archivo en disco).
- El rechazo de guardados obsoletos es correcto.
- `SPEC-PROMPT-004`: aceptada técnicamente.

## Bloque 0. Remates

1. El aviso de conflicto de versión pide recargar y eso borra lo escrito: debe pedir copiar el texto antes de recargar.
2. Los textos nuevos usan "usted" ("Recargue", "Edite", "Abra", "Puede completar"); el resto de la app usa "tú". Unifica.
3. Marca `SPEC-PROMPT-004` como `implementada` y anota la revisión en `docs/audit/prompt-export-validation.md`.
4. Commit de la documentación sin seguimiento (`docs/design/`, `docs/tasks/`). **El repositorio es público:** antes, sustituye en `UI-001-figma-brief.md` los enlaces de Figma y Drive por sus nombres. No incluyas `reports/` ni `Icon`.

## Bloque 1. `SPEC-PROMPT-005`: técnicas, diagnóstico, variantes y ajuste libre

Solo si Andrés confirmó las respuestas en su mensaje. Regístralas en la spec, márcala `aprobada`, escribe plan técnico y tareas, y construye.

- Proveedor: el puerto existente y el servidor Anthropic falso. Sin llamadas reales; la aceptación real queda pendiente.
- Nada se guarda sin vista previa y confirmación; cada confirmación crea una versión y conserva las anteriores.
- Sin dependencias nuevas. Si hace falta cambiar el esquema de base de datos, detente y explica por qué.
- Pruebas por criterio y verificación en el navegador.

## Reporte final

Qué se construyó, verificaciones, commits, pendientes y preguntas en una sola lista.
