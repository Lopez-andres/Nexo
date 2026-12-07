# Validación de SPEC-PROMPT-003

**Fecha:** 2026-12-07. **Estado:** aceptación técnica de Claude concedida (2026-12-07); aceptación de producto de Andrés concedida (2026-12-07); pendiente la repetición con análisis real.

Se creó un proyecto con análisis simulado en la base local mediante un script temporal que se eliminó. Chrome confirmó las siete secciones y estados, persistencia y recuperación de decisiones, extensión de 1.000 palabras con exclusión activa, vista previa exacta, creación de v2 guiada con v1 intacta y aviso de análisis obsoleto al recargar. No se probó con análisis real ni se completaron los escenarios de límite de texto, exclusión desactivada o doble clic.

| Criterio | Estado | Evidencia y límite |
|---|---|---|
| NEXO-PROMPT-301 | Comprobado | Chrome mostró siete secciones ordenadas con decisión pendiente inicial. |
| NEXO-PROMPT-302 | Comprobado | Chrome permitió seleccionar dos opciones, añadir texto propio y omitir. |
| NEXO-PROMPT-303 | Comprobado | Chrome permitió confirmar, editar y omitir una sección completa. |
| NEXO-PROMPT-304 | Comprobado | Chrome rechazó respuesta vacía con mensaje accionable. |
| NEXO-PROMPT-305 | Comprobado | Tras recargar Chrome, las siete decisiones persistieron. |
| NEXO-PROMPT-306 | Comprobado | Generar estuvo deshabilitado con pendientes y habilitado con 7 de 7 decididas. |
| NEXO-PROMPT-307 | Comprobado | Chrome mostró vista previa antes de confirmar. |
| NEXO-PROMPT-308 | Comprobado | Se guardó v2 con el Markdown previsualizado; v1 quedó intacta en historial. |
| NEXO-PROMPT-309 | Comprobado | `prompt-draft.test.ts`: sección omitida ausente del Markdown. |
| NEXO-PROMPT-310 | Comprobado | `prompt-draft.test.ts`: opciones en orden del análisis y respuesta al final. |
| NEXO-PROMPT-311 | Comprobado | `prompt-draft.test.ts`: mismo resultado para la misma entrada. |
| NEXO-PROMPT-312 | Comprobado | Chrome rechazó generar con todas omitidas e indicó incluir una sección. |
| NEXO-PROMPT-313 | Comprobado | Tras generar y recargar, Chrome indicó análisis de v1 desactualizado frente a v2 y bloqueó generar. |
| NEXO-PROMPT-314 | Comprobado | Con PostgreSQL detenido, Chrome conservó el texto al fallar una decisión; al fallar la creación conservó la vista previa y mostró un error recuperable. El historial siguió en v1 y el reintento tras restablecer la base creó v2. |
| NEXO-PROMPT-315 | Comprobado | Doble clic en Chrome creó solo v2; contrato concurrente pasa en memoria y PostgreSQL. |
| NEXO-PROMPT-316 | Comprobado | `PromptDraftService` se construye solo con repositorios, sin analizador ni variables de entorno, así que no puede llamar a un proveedor (prueba en `prompt-draft-service.test.ts`). `prompt-draft-privacy.test.ts` confirma que los archivos del flujo no importan adaptadores de IA ni usan `console`. La raíz de composición importa el adaptador de análisis por diseño (SPEC-AI-001). Revisión de Claude. |
| NEXO-PROMPT-317 | Comprobado | Chrome conservó 4.001 caracteres y notificó exceso de uno. |
| NEXO-PROMPT-318 | Comprobado | Chrome mostró el aviso para un borrador de más de 12.000 caracteres y permitió continuar hasta guardar v2. |
| NEXO-PROMPT-319 | Comprobado | `prompt-draft.test.ts`: frase fija para 1.000 palabras. |
| NEXO-PROMPT-320 | Comprobado | `prompt-draft.test.ts`: salida exacta sin instrucción de longitud. |
| NEXO-PROMPT-321 | Comprobado | Chrome rechazó 49 palabras conservando las decisiones visibles. |
| NEXO-PROMPT-322 | Comprobado | Vistas previas en Chrome con y sin exclusión mostraron la frase correspondiente. |

## Verificaciones

- `npm run typecheck`: aprobado.
- `npm test`: 17 archivos y 233 pruebas aprobados (revalidado por Claude).
- `npm run test:integration`: 6 archivos y 36 pruebas aprobados; prepara una base de pruebas vacía y aplica todas las migraciones.
- `npm run db:deploy`: migraciones de T2 y T3 aplicadas en la base local existente.
- `npm run build`: aprobado.
- `git diff --check`: aprobado antes de añadir este documento; se repetirá para el reporte final.

## Pendientes

- Repetir la revisión con análisis real cuando esté disponible.
- El rechazo de la confirmación cuando el Markdown ya no coincide con la vista previa tiene prueba de servicio; falta comprobarlo en el navegador (no bloqueante).
- Aceptación técnica (Claude) y de producto (Andrés) concedidas; la especificación pasa a `implementada`.
