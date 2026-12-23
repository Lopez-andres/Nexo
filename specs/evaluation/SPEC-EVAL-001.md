# SPEC-EVAL-001: Casos de prueba y comparación de versiones

**Estado:** propuesta
**Prioridad:** media, segunda etapa por D-PR-005
**Versión:** 0.1
**Última actualización:** 2026-12-14

## Relación con otras especificaciones

- **Hay que replantearla antes de aprobarla:** desde `SPEC-PROMPT-006` cada prompt tiene un solo texto y ya no hay versiones que comparar.
- Sigue D-PR-005: casos de prueba guardados para comparar versiones.
- Se apoya en proyectos/versiones de `SPEC-PROMPT-002`.
- Ejecuta una versión guardada sin modificarla; las mejoras pertenecen a `SPEC-PROMPT-005`.
- La ejecución con proveedores y las credenciales dependen de ADR-006.

## Problema

Sin casos repetibles, cambiar un prompt puede mejorar una respuesta y empeorar otra sin dejar evidencia comparable entre versiones.

## Objetivo

Guardar entradas representativas, ejecutarlas contra versiones específicas y presentar resultados con procedencia suficiente para una comparación reproducible.

## Alcance propuesto

- Crear, editar, ordenar, habilitar y archivar casos dentro de un proyecto de prompt.
- Un caso contiene nombre, entrada de prueba y criterios de revisión escritos por el usuario.
- Seleccionar dos o más versiones del mismo proyecto para una comparación.
- Ejecutar la misma entrada y configuración elegida contra cada versión seleccionada.
- Guardar entrada, versión exacta, proveedor/modelo reportado, fecha, salida y estado de ejecución.
- Mostrar resultados lado a lado y criterios para revisión humana.
- Permitir anotar el resultado de cada caso sin reescribir la respuesta del proveedor.
- Recuperar ejecuciones anteriores y distinguirlas de una ejecución nueva.

## Fuera de alcance propuesto

- Elegir automáticamente un ganador o afirmar que una versión es “mejor” sin criterios aprobados.
- Evaluar cadenas de pensamiento, seguridad de alto impacto o datos sensibles.
- Benchmark público entre cuentas o proyectos.
- Optimizar prompts automáticamente o cambiar versiones.
- Métricas de costo exacto si el proveedor no las reporta de forma confiable.

## Modelo de datos propuesto

```text
PromptTestCase
  id, projectId, name, input, reviewCriteria, enabled, createdAt, updatedAt

PromptEvaluationRun
  id, projectId, caseId, versionId, providerType, model, configurationSnapshot,
  output, status, errorKind, startedAt, completedAt

PromptEvaluationReview
  id, runId, reviewerId, rating, notes, createdAt
```

El modelo es conceptual y requiere decisión de almacenamiento, privacidad y propietario antes de migrar el esquema.

## Flujo propuesto

1. El usuario crea casos y define qué aspecto permite revisar cada uno.
2. Elige al menos dos versiones persistidas y una conexión/configuración de proveedor.
3. Nexo verifica que la conexión está lista y presenta versiones, casos y modelo antes de ejecutar.
4. Ejecuta cada combinación versión/caso y guarda estado, salida y procedencia.
5. Presenta resultados comparables; los fallos se muestran por celda sin ocultar los demás resultados.
6. El usuario revisa y registra una valoración o nota. No hay ganador automático.

## Reglas de negocio propuestas

- Una ejecución siempre referencia una versión inmutable y un caso capturado; una edición posterior del caso no cambia ejecuciones pasadas.
- Toda comparación usa exactamente los mismos casos, entradas y configuración para las versiones elegidas.
- El sistema conserva salidas parcialmente completadas si otra combinación falla, con estado explícito.
- Volver a ejecutar crea registros nuevos y no reemplaza resultados anteriores.
- Las entradas, criterios y salidas pueden contener información sensible; se debe definir retención y advertir el envío al proveedor.
- Ninguna puntuación agrega resultados de distintos casos sin una regla visible.
- Los logs contienen IDs/categorías mínimas, no el texto del caso, entrada o salida.

## Criterios de aceptación propuestos

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-EVAL-001 | un usuario define un caso completo | lo guarda | el caso queda asociado al proyecto y disponible tras recargar |
| NEXO-EVAL-002 | se intenta guardar un caso sin nombre, entrada o criterio | confirma | se bloquea con error por campo y conserva el resto |
| NEXO-EVAL-003 | existe un caso guardado | cambia su entrada o criterio | la edición afecta ejecuciones futuras y no altera resultados anteriores |
| NEXO-EVAL-004 | el proyecto tiene al menos dos versiones y un caso activo | inicia una comparación | el resumen muestra las versiones, casos, proveedor y modelo que se van a usar |
| NEXO-EVAL-005 | una comparación está configurada | se ejecuta | cada combinación guarda salida o error ligada a la versión y caso exactos |
| NEXO-EVAL-006 | una ejecución anterior existe | el usuario repite la prueba | se crea un nuevo registro y el resultado anterior permanece recuperable |
| NEXO-EVAL-007 | una versión/caso falla y otras terminan | concluye la ejecución | cada celda conserva estado independiente y los resultados exitosos siguen visibles |
| NEXO-EVAL-008 | hay ejecuciones de dos o más versiones para un caso | se abre la comparación | las salidas se muestran lado a lado con la misma entrada y procedencia |
| NEXO-EVAL-009 | el usuario califica un resultado | guarda su revisión | la calificación y nota se asocian a esa ejecución, sin alterar la salida del proveedor |
| NEXO-EVAL-010 | se revisan logs y persistencia | se ejecuta la evaluación | no se registra contenido sensible en logs y cada envío a proveedor está anunciado y autorizado por acción |

## Preguntas para Andrés

1. ¿La evaluación será solo revisión humana, o también habrá un modelo juez?
2. ¿Qué campos deben ser obligatorios: criterio de revisión, salida esperada o ambos?
3. ¿Qué datos pueden guardarse y durante cuánto tiempo, especialmente las salidas del proveedor?
4. ¿Las pruebas usarán configuración del servidor o conexiones por usuario según ADR-006?

## Notas de implementación

No construir antes de aprobar el tipo de evaluación, esquema de datos, retención y plan de costos/concurrencia. Ejecutar proveedores debe ser una acción explícita y presupuestable.
