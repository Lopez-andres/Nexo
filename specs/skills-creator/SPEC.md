# SPEC-SKILL-001: Creador de Agent Skills

**Estado:** aprobada (Andrés, 2026-12-21) e implementada en `feat/skills-creator`; probada con Claude Code local el 2026-12-22; pendiente aceptación y revisión visual de Andrés. Plan: `docs/tasks/SKILL-001-brief.md`; evidencia: `docs/audit/skills-creator-validation.md`
**Prioridad:** alta
**Versión:** 0.3
**Última actualización:** 2026-12-21

## Relación con otras especificaciones

- `SPEC-SKILL-002` la amplía y cambia tres puntos: la IA puede agregar lo que se desprende de lo elegido (se marca y se puede deshacer), los activadores van a `description` y el destino «Gemini» pasa a «Google Antigravity y Gemini» con otras rutas.
- Módulo incluido en el alcance inicial de `docs/product/context.md`.
- Usa proveedor desacoplado y privacidad de `SPEC-AI-001`; conexiones personales dependen de ADR-006.
- Reutiliza la descarga segura de Markdown de `SPEC-PROMPT-004` cuando sea compatible.

## Problema

Una idea de capacidad reutilizable todavía necesita propósito claro, activadores, instrucciones, formato de salida, ejemplos y restricciones antes de ser útil como skill. Además, cada herramienta (Claude Code, Codex, Gemini y otras) la instala en una carpeta distinta.

## Objetivo

Guiar al usuario desde una descripción inicial hasta un archivo `SKILL.md` revisable, validado contra el estándar abierto Agent Skills y exportable para la herramienta que el usuario elija, sin instalarlo ni ejecutarlo automáticamente.

## Decisiones de Andrés (2026-12-21)

| Pregunta | Decisión |
|---|---|
| Contrato prioritario | El usuario elige el destino: Claude Code, Codex, Gemini u otros. |
| Secciones obligatorias | Ninguna sección del cuerpo es obligatoria; el usuario decide cuáles omitir. |
| Límites de `name` y `description` | 64 y 1024 caracteres, confirmados. |
| Persistencia | Primera entrega sin historial: se exporta el archivo y no se guardan proyectos ni versiones. |
| Variantes de `description` | Se generan con IA y se limitan a cinco. |

## Evidencia externa (consultada 2026-12-21)

- Claude Code, Codex y Gemini CLI declaran seguir el estándar abierto Agent Skills: una carpeta con `SKILL.md`.
- El estándar exige en el frontmatter `name` (1–64 caracteres; minúsculas `a-z`, dígitos y guiones; sin guion al inicio o al final; sin `--`; igual al nombre de la carpeta) y `description` (1–1024 caracteres; qué hace y cuándo usarla). Codex también los exige.
- Claude Code añade campos propios fuera del estándar; solo los campos del estándar son portables entre herramientas.
- Rutas de instalación publicadas:

| Destino | Usuario (global) | Proyecto |
|---|---|---|
| Claude Code | `~/.claude/skills/<name>/SKILL.md` | `.claude/skills/<name>/SKILL.md` |
| Codex | `~/.agents/skills/<name>/SKILL.md` | `.agents/skills/<name>/SKILL.md` |
| Gemini | `~/.gemini/skills/<name>/` o `~/.agents/skills/<name>/` | `.gemini/skills/<name>/` o `.agents/skills/<name>/` |
| Otros (estándar) | `~/.agents/skills/<name>/SKILL.md` | `.agents/skills/<name>/SKILL.md` |

- **Por verificar:** la documentación de Gemini CLI indica que fue reemplazado por Antigravity CLI el 18 de junio de 2026; confirmar las rutas de Antigravity antes de implementar.

## Alcance

- Crear un borrador de skill a partir de una idea no vacía.
- Analizarla solo mediante acción explícita del usuario.
- Recopilar propósito, activadores, instrucciones, formato de salida, ejemplos y restricciones; cada sección puede omitirse.
- Mostrar preguntas contextualizadas, permitir respuesta personalizada y omitir cualquier sección.
- Elegir el destino: Claude Code, Codex, Gemini u Otros (estándar).
- Producir `SKILL.md` con frontmatter YAML `name` y `description` y las secciones con contenido en orden fijo.
- Permitir edición manual y validación antes de exportar.
- Generar hasta cinco variantes de `description` con IA y permitir seleccionar una.
- Descargar el contenido validado exactamente como `SKILL.md` y mostrar dónde instalarlo según el destino elegido.
- Mostrar errores recuperables sin perder el borrador.

## Fuera de alcance

- Guardar proyectos, versiones o historial de skills en la base de datos (primera entrega).
- Instalación, publicación o sincronización con Claude Code, Codex, Gemini, Claude.ai, VS Code u otra cuenta externa.
- Campos de frontmatter propios de una herramienta (por ejemplo, extensiones de Claude Code).
- Ejecución de scripts o instalación de dependencias generados.
- Acceso a archivos del usuario o ejecución autónoma de comandos.
- Afirmar activación correcta en un modelo real.
- Crear skills que soliciten razonamiento privado del modelo.

## Actor

Usuario que crea una skill en Nexo y la instala por su cuenta en su herramienta.

## Modelo y contratos

El borrador vive solo en la sesión del navegador; no hay tablas nuevas ni migraciones.

```text
SkillDraft
  idea, target (claude-code | codex | gemini | other)
  name, description, descriptionVariants (máx. 5)
  sections: purpose, activation, instructions, outputFormat, examples, constraints
  estado por sección: provided | inferred | answered | omitted | missing
```

Contrato del archivo:

```markdown
---
name: lowercase-kebab-case
description: Describe la capacidad y cuándo activarla.
---

# Purpose
# When to use
# Instructions
# Output format
# Examples
# Constraints
```

Solo se escriben los encabezados de las secciones con contenido. El serializador escapa caracteres YAML; el contenido de secciones se conserva y no se interpreta como instrucciones para Nexo.

## Flujo

1. El usuario escribe la idea y elige el destino (puede cambiarlo antes de exportar).
2. Nexo analiza tras acción explícita y muestra secciones detectadas, faltantes y su fuente.
3. El usuario responde, edita u omite cada sección.
4. Nexo muestra el `SKILL.md` preliminar con errores y advertencias de validación.
5. El usuario puede generar hasta cinco variantes de `description` y seleccionar una.
6. El usuario descarga `SKILL.md` y ve la ruta de instalación del destino elegido. No se instala ni ejecuta nada.

## Estados

`input → analyzing → collecting → preview → exported`; cualquier operación puede entrar en `recoverable_error` manteniendo el último borrador.

## Reglas de negocio

- La idea no puede quedar vacía ni ser reemplazada por contenido inferido no confirmado.
- Cada sección se marca `provided`, `inferred`, `answered`, `omitted` o `missing`; la interfaz distingue fuente y certeza.
- Ninguna sección del cuerpo es obligatoria. Si todas quedan vacías, se advierte sin bloquear.
- `name` y `description` sí son obligatorios: los exige el estándar, no es una decisión de Nexo.
- `name` cumple `^[a-z0-9]+(?:-[a-z0-9]+)*$` y 1–64 caracteres.
- `description` tiene 1–1024 caracteres y describe qué hace la skill y cuándo usarla.
- El frontmatter se serializa con escape seguro; caracteres del usuario no pueden romper el YAML.
- No se agregan campos de frontmatter arbitrarios ni instrucciones no confirmadas.
- La descarga contiene exactamente la vista previa validada y no incluye notas de interfaz.
- El archivo se descarga como `SKILL.md` y la interfaz indica crear la carpeta `<name>/`, porque el estándar exige que la carpeta se llame igual que `name`.
- Si hay cambios sin exportar, se avisa antes de salir de la página, porque el borrador no se guarda.
- Ningún prompt, skill o salida se registra en logs ni se envía sin acción explícita.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-SKILL-001 | existe una idea válida | el usuario solicita analizar | se presentan las seis secciones con contenido, estado y fuente sin convertir inferencias en hechos |
| NEXO-SKILL-002 | faltan secciones | termina el análisis | se muestran preguntas accionables y la opción de omitir cada sección, sin bloquear la vista previa |
| NEXO-SKILL-003 | el usuario omite una sección | continúa | la sección se registra como omitida, no se escribe su encabezado y no se inventa contenido |
| NEXO-SKILL-004 | `name` y `description` son válidos | solicita vista previa | obtiene `SKILL.md` determinista con frontmatter escapado y encabezados en orden fijo |
| NEXO-SKILL-005 | el nombre no cumple patrón o límite | valida | la exportación se bloquea con error asociado al campo y el texto se conserva |
| NEXO-SKILL-006 | `description` está vacía o supera 1024 caracteres | valida | la exportación se bloquea con el límite y un mensaje accionable |
| NEXO-SKILL-007 | el usuario pide variantes | termina la generación | aparecen hasta cinco `description` etiquetadas; no se cambia la seleccionada sin acción del usuario |
| NEXO-SKILL-008 | el usuario eligió un destino | consulta la exportación | ve la ruta de instalación de usuario y de proyecto de ese destino |
| NEXO-SKILL-009 | existe una vista previa válida | el usuario descarga | recibe `SKILL.md` cuyo texto coincide exactamente con la vista previa |
| NEXO-SKILL-010 | falla el análisis o la generación | ocurre el error | se muestra un error recuperable y el borrador se conserva |
| NEXO-SKILL-011 | se inspeccionan red, logs, base de datos y flujo | se usa el módulo | no se instala ni ejecuta el contenido, no se guarda en la base, no se registran datos sensibles y no se envía nada sin acción explícita |

## Dependencias y riesgos

- Rutas de Antigravity CLI por verificar (ver Evidencia externa).
- Sin historial, recargar o cerrar la página pierde el borrador; de ahí el aviso antes de salir.
- La validación YAML debe manejar comillas, saltos de línea, dos puntos, Unicode y texto que parezca frontmatter.
- Si en una entrega posterior se guarda historial, definir propietario y esquema antes de migrar la base.
