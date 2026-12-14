# Validación de SPEC-PROMPT-004

**Fecha:** 2026-12-14
**Especificación:** `SPEC-PROMPT-004`
**Entorno manual:** proyecto ficticio `NEXT-001 export test` en localhost; se creó v1 con `[DATO: ciudad]`.

**Revisión:** Claude aceptó técnicamente SPEC-PROMPT-004 tras revisar NEXT-001 (2026-12-14). La aceptación del comportamiento se basó en captura/interceptación del portapapeles y descarga del navegador; no se inspeccionó el portapapeles del sistema ni el archivo guardado en disco.

## Evidencia por criterio

| Criterio | Estado | Evidencia y límite |
|---|---|---|
| NEXO-PROMPT-401 | Parcial | El navegador completó `navigator.clipboard.writeText` y mostró confirmación de v2. La llamada recibe `activeContent` sin transformación; el portapapeles virtual no permitió pegar para comparar el texto recibido. |
| NEXO-PROMPT-402 | Parcial | El navegador mostró que inició la descarga. La prueba unitaria confirma nombre `Proyecto-v3.md`, MIME Markdown UTF-8 y texto exacto del `Blob`. La política del navegador bloqueó `chrome://downloads`, por lo que no se inspeccionó el archivo descargado ni el nombre final en el navegador. |
| NEXO-PROMPT-403 | Comprobado | Se dejó un cambio sin guardar y la copia mostró éxito para v2; el handler usa la versión activa guardada. |
| NEXO-PROMPT-404 | Comprobado | El marcador de v1 abrió el diálogo con acciones para completar, copiar incompleta y cancelar. |
| NEXO-PROMPT-405 | Comprobado | `Ir a completar` enfocó el editor; al sustituir el marcador y guardar se creó v2 manual y v1 quedó en el historial. |
| NEXO-PROMPT-406 | Parcial | El navegador confirmó `Descargar incompleta` e indicó que inició la descarga. `Blob` conserva el texto exacto en la prueba unitaria; no se pudo abrir la página interna para inspeccionar el archivo recibido. |
| NEXO-PROMPT-407 | Comprobado | Cancelar cerró el diálogo sin mostrar resultado de exportación ni crear una versión. También se probó Escape; el foco volvió al control que abrió el diálogo. |
| NEXO-PROMPT-408 | Pendiente | No se forzó una denegación del portapapeles en el navegador. El `catch` muestra `role="alert"` y dirige a la versión del historial. |
| NEXO-PROMPT-409 | Comprobado | El diff no incluye cambios de esquema ni dependencias. Las operaciones son del lado del navegador y no llaman a IA ni a un endpoint. |

## Verificaciones automatizadas

- `npm run typecheck`: aprobado.
- `npm test`: 18 archivos, 241 pruebas aprobadas.
- `npm run test:integration`: 7 archivos, 50 pruebas aprobadas contra PostgreSQL.
- `npm run build`: aprobado; rutas `/`, `/prompts/new`, `/prompts/[projectId]` y `/api/health` compiladas.
- `git diff --check`: aprobado.

La aceptación técnica completa requiere que Claude revise la implementación y que se complete la verificación manual pendiente de descarga/copia en un navegador con acceso normal a esos resultados.
