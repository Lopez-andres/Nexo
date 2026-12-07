# Lógica de negocio reconstruida

**Estado:** propuesta de modelo basada en el artefacto; requiere validación de producto.

## Flujo común

```text
Entrada → análisis → preguntas faltantes → selección del usuario
        → borrador → refinamiento → versiones → exportación
```

## Estados observables

| Estado | Significado |
|---|---|
| `input` | No existe todavía un análisis activo. |
| `analyzing` | Claude está procesando la entrada. |
| `collect` | Faltan secciones y el asistente guía preguntas. |
| `review` | Las decisiones están completas y el usuario revisa. |
| `work` | El usuario puede aplicar técnicas, variantes o ajustes. |
| `error` | La operación falló; se conserva el trabajo local recuperable. |

## Reglas comunes

- La entrada base es la fuente de intención.
- La IA puede redactar, ordenar y sugerir; no puede inventar datos del usuario.
- Una modificación no reemplaza la versión anterior: crea una versión nueva.
- Las secciones omitidas no deben aparecer en la salida solo por completar una plantilla.
- Las operaciones que requieren Claude deben tener un modo manual o un mensaje de recuperación claro.

## Prompt creator

1. El usuario introduce un prompt base.
2. El sistema clasifica cada sección como presente o faltante.
3. Por cada faltante muestra una pregunta específica y opciones adaptadas.
4. El usuario puede seleccionar varias opciones o escribir una respuesta propia.
5. El sistema genera una estructura Markdown con las secciones resueltas.
6. El usuario puede aplicar técnicas, cambiar respuestas, generar variantes o añadir un ajuste libre.
7. Cada operación de reescritura conserva la versión anterior.

## Skills creator

1. El usuario describe una capacidad reutilizable.
2. El sistema identifica propósito, activadores, instrucciones, formato, ejemplos y restricciones.
3. Produce un `SKILL.md` con frontmatter.
4. Valida el nombre y la descripción.
5. Permite revisar variantes de la descripción antes de exportar.

## Reports creator

1. El usuario pega apuntes o adjunta documentos.
2. Los documentos legibles se extraen localmente; las imágenes requieren la capacidad de Claude.
3. El sistema clasifica notas y detecta temas, sesiones, fuentes y títulos.
4. Guía elecciones sobre audiencia, contenido, estructura, estilo y paleta.
5. El usuario revisa las elecciones.
6. Se genera o modifica un HTML autocontenido con pestañas CSS.
7. La vista previa se sanitiza antes de insertarse.

## Reglas que todavía no deben darse por definitivas

- Las siete secciones del prompt creator pueden cambiar en el producto independiente.
- El modelo de versiones y el historial de cinco elementos son decisiones del artefacto, no requisitos aprobados.
- El uso de temperatura, top-p, top-k y `maxTokens` depende del proveedor y no debe exponerse como contrato universal.
- Las técnicas “Chain of Thought” y “ReAct” requieren revisión de seguridad y de compatibilidad con el proveedor.
