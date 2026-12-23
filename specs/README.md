# Especificaciones de Nexo

Las especificaciones son el contrato que Codex implementa bajo la dirección técnica de Claude. Una carpeta por módulo evita mezclar decisiones y criterios de aceptación.

## Estados

- `propuesta`: en discusión.
- `aprobada`: lista para construcción.
- `implementada`: construida y verificada.
- `superseded`: reemplazada por otra especificación o decisión.

## Módulos

- [Fundación ejecutable](foundation/SPEC.md)
- [Análisis estructurado de prompts](ai/SPEC-AI-001.md)
- [Creador de prompts](prompt-creator/SPEC.md)
- [Creador de prompts: espacio de trabajo persistente](prompt-creator/SPEC-PROMPT-002.md)
- [Creador de prompts: respuestas y borrador estructurado](prompt-creator/SPEC-PROMPT-003.md)
- [Creador de prompts: copiar y descargar una versión](prompt-creator/SPEC-PROMPT-004.md)
- [Creador de prompts: diagnóstico, técnicas, variantes y ajuste](prompt-creator/SPEC-PROMPT-005.md) (`implementada`; pendiente proveedor real; en pantalla solo queda «Ajuste libre»)
- [Creador de prompts: texto único, título y técnicas](prompt-creator/SPEC-PROMPT-006.md) (`implementada`; pendiente aceptación)
- [Creador de prompts: límite de palabras en la respuesta](prompt-creator/SPEC-PROMPT-007.md) (`implementada`; pendiente aceptación)
- [Casos de prueba y comparación de versiones](evaluation/SPEC-EVAL-001.md) (`propuesta`; replantear: ya no hay versiones)
- [Creador de Agent Skills](skills-creator/SPEC.md) (`aprobada`, implementada; pendiente aceptación)
- [Creador de Agent Skills: opciones guiadas y moldeado con IA](skills-creator/SPEC-SKILL-002.md) (`implementada`; pendiente aceptación)
- [Estudio en una sola pantalla](ui/SPEC-UI-001.md) (`implementada`; pendiente aceptación visual)
- [Texto vivo, historial claro y una interfaz que acompaña](ui/SPEC-UI-002.md) (`implementada`; pendiente aceptación)
- [Inicio de sesión con Google](auth/SPEC-AUTH-001.md) (construida; pendiente revisión y entrada real)
- [Creador de informes](reports-creator/SPEC.md) (`superseded`)
- [Plantilla de especificación](_template.md)
