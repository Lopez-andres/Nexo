# Tablero de decisiones: creador de prompts

**Estado:** decisiones parciales confirmadas; quedan puntos abiertos
**Fecha:** 2026-11-14

Estas decisiones afectan `SPEC-PROMPT-001`. No deben interpretarse como aprobadas hasta que Andrés las confirme.

## D-PR-001 · Proveedor de IA

**Pregunta:** ¿Cómo debe comunicarse Nexo con los modelos?

| Opción | Ventajas | Costes y riesgos |
|---|---|---|
| A. Un proveedor fijo | Implementación inicial simple. | Dependencia fuerte y migración costosa. |
| B. Adaptador con un proveedor inicial | Permite cambiar de proveedor sin tocar el dominio. | Requiere definir un contrato interno. |
| C. Varios proveedores desde el MVP | Flexibilidad para el usuario. | Más configuración, pruebas y soporte. |

**Decisión de Andrés:** B. Crear una interfaz interna para análisis, metadatos, reescritura y variantes; implementar un proveedor inicial sin cerrar el diseño a un único proveedor.

## D-PR-002 · Unidad de trabajo

**Pregunta:** ¿Qué se guarda?

| Opción | Ventajas | Costes y riesgos |
|---|---|---|
| A. Historial de resultados | Es cercano al artefacto. | No recupera una sesión completa. |
| B. Proyecto versionado | Recupera entrada, respuestas, decisiones y versiones. | Requiere modelo de datos y persistencia. |
| C. Proyecto colaborativo | Permite compartir y revisar. | Excede el primer MVP. |

**Decisión de Andrés:** B. El proyecto versionado será la unidad principal de trabajo. La persistencia multi-dispositivo se considera parte del producto y queda respaldada por D-PR-006.

## D-PR-003 · Extensión de la respuesta

**Pregunta:** ¿Cómo se expresa la longitud deseada?

| Opción | Ventajas | Costes y riesgos |
|---|---|---|
| A. Solo tokens | Coincide con APIs. | No es comprensible para todos los usuarios. |
| B. Solo palabras | Es intuitivo. | No controla directamente el consumo del modelo. |
| C. Palabras para el usuario + tokens internos | Claridad para el usuario y compatibilidad técnica. | Requiere explicar que es una estimación. |

**Decisión de Andrés:** B. Mostrar y controlar la extensión como preferencia en palabras. Los tokens siguen siendo un parámetro técnico interno o del proveedor, no el control principal del usuario. Código, JSON y tablas deben tener excepciones explícitas.

**Actualización (2026-12-23):** el control pasa a ser un deslizador de 50 a 1.000 palabras que escribe una línea en el prompt ([SPEC-PROMPT-007](../../specs/prompt-creator/SPEC-PROMPT-007.md)). La excepción de código, JSON y tablas se retira como *(propuesta)*, pendiente de Andrés.

## D-PR-004 · Razonamiento del modelo

**Pregunta:** ¿Qué reemplaza la opción “pensar paso a paso”?

| Opción | Ventajas | Costes y riesgos |
|---|---|---|
| A. Mantenerla igual | Conserva el comportamiento recuperado. | Puede pedir exposición de razonamiento interno. |
| B. Usar criterios de verificación | Mejora calidad sin exigir cadenas de pensamiento. | No garantiza el mismo resultado en tareas complejas. |
| C. Separar modo interno y salida breve | Permite pedir trabajo interno y entregar solo conclusión. | Depende de capacidades del proveedor. |

**Decisión de Andrés:** B por defecto. Pedir comprobaciones, supuestos y una respuesta final concisa; no exigir que el modelo revele su razonamiento privado.

## D-PR-005 · Evaluación

**Pregunta:** ¿Cuándo se compara un prompt?

| Opción | Ventajas | Costes y riesgos |
|---|---|---|
| A. Solo revisión cualitativa | Es barata y rápida. | No permite medir regresiones. |
| B. Casos de prueba guardados | Hace comparables las versiones. | Requiere modelo de casos y criterios. |
| C. Benchmark con varios modelos | Más rigor. | Coste y complejidad altos. |

**Decisión de Andrés:** B como segunda etapa. La primera entrega debe conservar la estructura necesaria para añadir casos de prueba, aunque la ejecución de modelos reales pueda llegar después.

## D-PR-006 · Persistencia

**Pregunta:** ¿Cómo se reduce la pérdida de trabajo?

| Opción | Ventajas | Costes y riesgos |
|---|---|---|
| A. `localStorage` | No requiere backend. | Límites, pérdida por navegador y sin multi-dispositivo. |
| B. IndexedDB + exportación/importación | Mejor capacidad y recuperación manual. | Más lógica en frontend. |
| C. Cuenta y backend desde el inicio | Recuperación entre dispositivos. | Autenticación, seguridad y costes desde el primer sprint. |

**Decisión de Andrés:** C. Nexo debe contemplar cuentas y base de datos desde la fundación del producto, con entrega gradual para no dispersar la primera construcción.

## D-PR-007 · Secciones del prompt

**Decisión de Andrés (2026-12-06):** las siete secciones (`role`, `task`, `audience`, `context`, `tone`, `format`, `examples`) son el contrato definitivo del creador de prompts. Sustituye la nota de que podían cambiar en el producto independiente.

## Decisiones confirmadas

- D-PR-001: opción B.
- D-PR-002: opción B.
- D-PR-003: opción B.
- D-PR-004: opción B.
- D-PR-005: opción B.
- D-PR-006: opción C.
- D-PR-007: siete secciones definitivas.
- Dirección general: producto robusto, compartible, persistente y extensible; no MVP desechable.

## Decisiones que todavía debe confirmar Andrés

- Confirmar si el creador de prompts sigue siendo la primera funcionalidad a construir.
- Confirmar si Repaso se descarta definitivamente o solo queda fuera del primer MVP.
