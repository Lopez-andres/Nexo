# Validación de SPEC-PROMPT-003

**Fecha:** 2026-12-07. **Estado:** aceptación pendiente; revisión visual no ejecutada.

El navegador integrado informó que su host no está disponible. Se creó un proyecto con un análisis simulado en la base local mediante un script temporal, que no se conservó en el repositorio. No se ha probado el flujo en el navegador ni con un análisis real.

| Criterio | Estado | Evidencia y límite |
|---|---|---|
| NEXO-PROMPT-301 | Por verificar | El servicio inicializa las siete decisiones; falta comprobación visual. |
| NEXO-PROMPT-302 | Por verificar | Panel implementado; falta comprobación visual e interacción. |
| NEXO-PROMPT-303 | Por verificar | Panel implementado; falta comprobación visual e interacción. |
| NEXO-PROMPT-304 | Por verificar | Validación y handler probados; falta verificar el estado en interfaz. |
| NEXO-PROMPT-305 | Por verificar | Contrato de persistencia pasa en memoria y PostgreSQL; falta recargar interfaz. |
| NEXO-PROMPT-306 | Por verificar | Condición implementada en panel; falta comprobación visual. |
| NEXO-PROMPT-307 | Por verificar | Servicio de vista previa probado; falta confirmar el flujo visual. |
| NEXO-PROMPT-308 | Por verificar | Servicio conserva la versión anterior; falta confirmar el contenido mostrado en interfaz. |
| NEXO-PROMPT-309 | Comprobado | `prompt-draft.test.ts`: sección omitida ausente del Markdown. |
| NEXO-PROMPT-310 | Comprobado | `prompt-draft.test.ts`: opciones en orden del análisis y respuesta al final. |
| NEXO-PROMPT-311 | Comprobado | `prompt-draft.test.ts`: mismo resultado para la misma entrada. |
| NEXO-PROMPT-312 | Por verificar | Dominio rechaza todas omitidas; falta comprobar mensaje y bloqueo en interfaz. |
| NEXO-PROMPT-313 | Por verificar | Servicio detecta y rechaza análisis obsoleto; falta comprobar interfaz. |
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

- Completar los escenarios de T8 en navegador, incluyendo límites, recarga, doble clic y análisis desactualizado, y repetir la revisión con un análisis real cuando esté disponible.
- Ampliar la cobertura automatizada de los criterios que hoy dependen de revisión visual.
- El servidor rechaza la confirmación si el contenido reconstruido ya no coincide con la vista previa; falta comprobar ese caso en el navegador.
- Revisar la dependencia indirecta del adaptador de IA a través de la raíz de composición compartida; no se ha demostrado que el flujo completo evite importarla.
- Claude revisa la aceptación técnica; Andrés acepta producto. No se modifica el estado de la especificación.
