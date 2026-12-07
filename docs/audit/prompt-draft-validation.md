# Validación de SPEC-PROMPT-003

**Fecha:** 2026-12-07. **Estado:** revisión manual parcial; aceptación pendiente.

Se creó un proyecto con análisis simulado en la base local mediante un script temporal que se eliminó. Chrome confirmó las siete secciones y estados, persistencia y recuperación de decisiones, extensión de 1.000 palabras con exclusión activa, vista previa exacta, creación de v2 guiada con v1 intacta y aviso de análisis obsoleto al recargar. No se probó con análisis real ni se completaron los escenarios de límite de texto, exclusión desactivada o doble clic.

| Criterio | Estado | Evidencia y límite |
|---|---|---|
| NEXO-PROMPT-301 | Comprobado | Chrome mostró siete secciones ordenadas con decisión pendiente inicial. |
| NEXO-PROMPT-302 | Por verificar | Preguntas y opciones visibles; falta probar selección, texto propio y omisión en interacción. |
| NEXO-PROMPT-303 | Por verificar | Texto completo y confirmar visibles; falta probar edición y omisión interactiva. |
| NEXO-PROMPT-304 | Por verificar | Validación y handler probados; falta verificar el estado en interfaz. |
| NEXO-PROMPT-305 | Comprobado | Tras recargar Chrome, las siete decisiones persistieron. |
| NEXO-PROMPT-306 | Comprobado | Generar estuvo deshabilitado con pendientes y habilitado con 7 de 7 decididas. |
| NEXO-PROMPT-307 | Comprobado | Chrome mostró vista previa antes de confirmar. |
| NEXO-PROMPT-308 | Comprobado | Se guardó v2 con el Markdown previsualizado; v1 quedó intacta en historial. |
| NEXO-PROMPT-309 | Comprobado | `prompt-draft.test.ts`: sección omitida ausente del Markdown. |
| NEXO-PROMPT-310 | Comprobado | `prompt-draft.test.ts`: opciones en orden del análisis y respuesta al final. |
| NEXO-PROMPT-311 | Comprobado | `prompt-draft.test.ts`: mismo resultado para la misma entrada. |
| NEXO-PROMPT-312 | Por verificar | Dominio rechaza todas omitidas; falta comprobar mensaje y bloqueo en interfaz. |
| NEXO-PROMPT-313 | Comprobado | Tras generar y recargar, Chrome indicó análisis de v1 desactualizado frente a v2 y bloqueó generar. |
| NEXO-PROMPT-314 | Por verificar | Servicio conserva decisiones ante fallo y handlers normalizan errores; falta probar interacción y fallo de persistencia en interfaz. |
| NEXO-PROMPT-315 | Por verificar | Contrato concurrente pasa en memoria y PostgreSQL; falta doble clic en navegador. |
| NEXO-PROMPT-316 | Por verificar | Archivos del flujo no importan directamente adaptadores ni usan console; la raíz de composición compartida importa el adaptador existente de análisis. Falta demostrar toda la ruta de ejecución. |
| NEXO-PROMPT-317 | Por verificar | Dominio rechaza 4.001 caracteres; falta verificar preservación y mensaje en interfaz. |
| NEXO-PROMPT-318 | Por verificar | Dominio devuelve aviso para salida larga; falta verificar visualización y continuación. |
| NEXO-PROMPT-319 | Comprobado | `prompt-draft.test.ts`: frase fija para 1.000 palabras. |
| NEXO-PROMPT-320 | Comprobado | `prompt-draft.test.ts`: salida exacta sin instrucción de longitud. |
| NEXO-PROMPT-321 | Por verificar | Dominio rechaza valor fuera del rango; falta comprobar conservación de decisiones en interfaz. |
| NEXO-PROMPT-322 | Por verificar | Dominio prueba la frase con y sin exclusión; falta revisar el control visual. |

## Verificaciones

- `npm run typecheck`: aprobado.
- `npm test`: 17 archivos y 229 pruebas aprobados.
- `npm run test:integration`: 6 archivos y 36 pruebas aprobados; prepara una base de pruebas vacía y aplica todas las migraciones.
- `npm run db:deploy`: migraciones de T2 y T3 aplicadas en la base local existente.
- `npm run build`: aprobado.
- `git diff --check`: aprobado antes de añadir este documento; se repetirá para el reporte final.

## Pendientes

- Completar en navegador los límites de texto, exclusión desactivada, doble clic y versión manual obsoleta; repetir la revisión con análisis real cuando esté disponible.
- Ampliar la cobertura automatizada de los criterios que hoy dependen de revisión visual.
- El servidor rechaza la confirmación si el contenido reconstruido ya no coincide con la vista previa; falta comprobar ese caso en el navegador.
- Revisar la dependencia indirecta del adaptador de IA a través de la raíz de composición compartida; no se ha demostrado que el flujo completo evite importarla.
- Claude revisa la aceptación técnica; Andrés acepta producto. No se modifica el estado de la especificación.
