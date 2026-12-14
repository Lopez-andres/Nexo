# Plan técnico y tareas: SPEC-PROMPT-004

**Estado:** aprobado para construcción por instrucción de Andrés (2026-12-14); revisión técnica de Claude pendiente
**Especificación:** [SPEC-PROMPT-004](../../specs/prompt-creator/SPEC-PROMPT-004.md)
**Base:** punto 9 de [SPEC-PROMPT-001](../../specs/prompt-creator/SPEC.md) y `NEXO-PROMPT-007`.

## Decisiones técnicas

- Las acciones se añaden al `PromptWorkspaceView`; reciben el contenido persistido de `active.content`, que el componente ya deriva del historial ordenado.
- No usar Server Action, base de datos, API de proveedor ni dependencia. Portapapeles y archivo se manejan con APIs del navegador.
- Detector de marcadores y generador del nombre se mantienen como funciones puras en `src/app/prompts/export.ts` para pruebas deterministas.
- Un estado de aviso modal conserva la acción solicitada (`copy` o `download`). Confirmar invoca esa misma acción; cancelar no produce efectos. `Editar` cierra el aviso, enfoca el textarea actual y da una indicación de guardar la nueva versión.
- Las operaciones usan la versión guardada incluso si el textarea contiene cambios locales. Un mensaje junto a las acciones lo explica.
- El error de portapapeles remite a la versión activa desplegable del historial para obtener manualmente el texto exacto, sin reemplazar cambios locales del editor.
- Errores y resultados se exponen con `role="status"` / `role="alert"`; controles del aviso tienen nombre accesible y soporte de teclado nativo.
- La descarga crea un `Blob` `text/markdown;charset=utf-8`, usa un enlace temporal con `download` y revoca la URL después del clic. Nombre: `<slug-seguro>-v<N>.md`.

## Archivos previstos

- `specs/prompt-creator/SPEC-PROMPT-004.md`: contrato y aceptación.
- `docs/tasks/PROMPT-004-brief.md`: plan y trazabilidad.
- `specs/README.md`: índice de la nueva especificación.
- `src/app/prompts/export.ts`: detector de marcadores y nombre de archivo.
- `src/app/prompts/[projectId]/prompt-workspace.tsx`: acciones, aviso, estados y foco del editor.
- `src/app/prompts/prompts.module.css`: presentación responsive y accesible del diálogo.
- `tests/unit/app/prompt-export.test.ts`: pruebas de funciones puras.
- `docs/audit/prompt-export-validation.md`: resultado por criterio y verificación de navegador.

No se cambiarán contratos de dominio, esquema Prisma, migraciones ni dependencias.

## Tareas trazables

| Tarea | Trabajo | Criterios |
|---|---|---|
| T1 | Implementar detector de marcadores y nombre seguro, con pruebas unitarias. | 401, 402, 404 |
| T2 | Integrar botones con el contenido de la versión activa guardada y el aviso de cambios locales sin guardar. | 401, 402, 403 |
| T3 | Implementar aviso accesible y rutas de editar, confirmar y cancelar. | 404, 405, 406, 407 |
| T4 | Manejar resultados/errores de portapapeles y la descarga UTF-8. | 401, 402, 408 |
| T5 | Revisar diff, dependencias, persistencia, logs y ejecutar verificaciones automatizadas y manuales en navegador. | 409 y todos los anteriores |

## Verificación

- Pruebas unitarias para patrón de marcadores y filename.
- `npm run typecheck`, `npm test`, `npm run test:integration`, `npm run build` y `git diff --check`.
- Navegador: copiar exacto, descargar y abrir el `.md`, cambios sin guardar, marcador con editar/confirmar/cancelar, fallo de permisos de portapapeles si se puede simular, teclado y anuncios accesibles.
- La prueba de navegador usará un proyecto y contenido ficticios. No se requiere API key ni llamada a Anthropic.

## Riesgos y límites

- El permiso del portapapeles depende del navegador y del contexto seguro; los fallos deben mantener disponible la copia manual.
- La descarga la inicia el navegador; la prueba manual comprueba el archivo recibido y su contenido, además del nombre.
- Claude debe revisar técnicamente criterios, código y evidencia antes de marcar la especificación como implementada.
