# SPEC-SKILL-001: Creador de Agent Skills

**Estado:** propuesta
**Prioridad:** alta
**Versión:** 0.2
**Última actualización:** 2026-12-14

## Relación con otras especificaciones

- Módulo incluido en el alcance inicial de `docs/product/context.md`.
- Usa proveedor desacoplado y privacidad de `SPEC-AI-001`; conexiones personales dependen de ADR-006.
- Reutilizará la edición/exportación segura de Markdown cuando sea compatible.

## Problema

Una idea de capacidad reutilizable todavía necesita propósito claro, activadores, instrucciones, formato de salida, ejemplos y restricciones antes de ser útil como skill.

## Objetivo

Guiar al usuario desde una descripción inicial hasta un archivo `SKILL.md` revisable, validado y exportable, sin instalarlo ni ejecutarlo automáticamente.

## Evidencia del artefacto

La versión recuperada produce `SKILL.md` con frontmatter `name` y `description`, cuerpo por secciones, valida el nombre y la descripción, y permite proponer hasta cinco variantes de descripción. Incluye recomendaciones sobre ejemplos, checklists, validación, plantillas, divulgación progresiva y scripts. La compatibilidad exacta entre herramientas no está verificada como estándar común.

## Alcance propuesto

- Crear un proyecto de skill a partir de una idea no vacía.
- Analizarla solo mediante acción explícita del usuario.
- Recopilar propósito, activadores, instrucciones, formato de salida, ejemplos y restricciones.
- Mostrar preguntas contextualizadas para datos requeridos; permitir respuesta personalizada y omitir campos opcionales.
- Producir `SKILL.md` con frontmatter YAML `name` y `description` y secciones en orden fijo.
- Permitir edición manual y validación antes de guardar.
- Generar entre una y cinco variantes de descripción y permitir seleccionar una.
- Conservar versiones guardadas y descargar el contenido validado exactamente como `.md`.
- Mostrar errores recuperables sin perder el borrador.
- Validar estructura y límites acordados antes de exportar.

## Fuera de alcance propuesto

- Instalación, publicación o sincronización con Claude Code, Claude.ai, VS Code u otra cuenta externa.
- Ejecución de scripts o instalación de dependencias generados.
- Acceso a archivos del usuario o ejecución autónoma de comandos.
- Afirmar activación correcta en un modelo real.
- Crear skills que soliciten razonamiento privado del modelo.

## Actor

Usuario que crea y mantiene una skill en su espacio de trabajo de Nexo.

## Modelo y contratos propuestos

```text
SkillProject
  id, ownerId, name, idea, createdAt, updatedAt

SkillVersion
  id, projectId, number, content, createdAt

SkillDraft
  purpose, activation, instructions, outputFormat, examples, constraints
  decisions/status por campo; variantes de description
```

Contrato base del archivo:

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

El contrato de nombre/description y los encabezados es una propuesta interna de Nexo hasta decidir el estándar objetivo. Como límites iniciales se proponen `name` de 1–64 caracteres y `description` de 1–1024 caracteres. El serializador debe escapar caracteres YAML; el contenido de secciones se conserva y no se interpreta como instrucciones para Nexo.

## Flujo propuesto

1. El usuario crea un proyecto con nombre y descripción de la capacidad.
2. Nexo analiza tras acción explícita y muestra campos detectados, faltantes y su fuente.
3. El usuario responde preguntas requeridas, revisa los campos y puede omitir ejemplos u otros campos opcionales.
4. Nexo muestra un `SKILL.md` preliminar y errores/advertencias de validación.
5. El usuario puede editar cualquier campo, generar variantes de description y seleccionar una.
6. El usuario confirma guardar. Nexo crea una versión nueva y muestra su contenido.
7. El usuario descarga el Markdown exacto. No se instala ni ejecuta automáticamente.

## Estados propuestos

`input → analyzing → collecting → preview → saved`; cualquier operación puede entrar en `recoverable_error` manteniendo el último borrador.

## Reglas de negocio propuestas

- La idea no puede quedar vacía ni ser reemplazada por contenido inferido no confirmado.
- Cada campo se marca `provided`, `inferred`, `answered`, `omitted` o `missing`; el UI distingue fuente y certeza.
- Para generar se exigen propósito, activadores e instrucciones. Formato, ejemplos y restricciones pueden omitirse, con encabezado omitido si no tienen contenido.
- `name` cumple `^[a-z0-9]+(?:-[a-z0-9]+)*$` y el límite de longitud acordado.
- `description` no está vacía, tiene límite explícito y describe qué hace la skill y cuándo usarla.
- Frontmatter se serializa con escape seguro; caracteres del usuario no pueden romper el YAML.
- No se agregan campos de frontmatter arbitrarios ni instrucciones no confirmadas.
- La salida previa no modifica una versión. Confirmar guardar crea una versión inmutable nueva.
- La descarga contiene exactamente la versión guardada y no incluye notas de interfaz.
- Ningún prompt, skill o salida se registra en logs ni se envía sin acción explícita.

## Criterios de aceptación propuestos

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-SKILL-001 | existe una idea válida | el usuario solicita analizar | se presentan los seis campos con contenido, estado y fuente sin convertir inferencias en hechos |
| NEXO-SKILL-002 | faltan propósito, activadores o instrucciones | termina el análisis | se bloquea generar y se muestran preguntas accionables solo para esos campos requeridos |
| NEXO-SKILL-003 | falta un campo opcional | el usuario decide continuar | el campo se registra como omitido y no se inventa contenido |
| NEXO-SKILL-004 | hay campos requeridos resueltos | solicita vista previa | obtiene `SKILL.md` determinista con frontmatter escapado y encabezados en orden fijo |
| NEXO-SKILL-005 | el nombre no cumple patrón o límite | valida | la exportación se bloquea con error asociado al campo y el texto se conserva |
| NEXO-SKILL-006 | description está vacía o supera el límite | valida | la exportación se bloquea con el límite y un mensaje accionable |
| NEXO-SKILL-007 | el usuario pide variantes | termina la generación | aparecen entre una y cinco descriptions etiquetadas; no se cambia la seleccionada sin acción del usuario |
| NEXO-SKILL-008 | existe una vista previa válida | el usuario edita o confirma | editar no cambia versiones; confirmar crea una nueva versión recuperable |
| NEXO-SKILL-009 | existe una versión guardada | el usuario descarga | recibe un `.md` cuyo texto coincide exactamente con esa versión |
| NEXO-SKILL-010 | falla análisis o persistencia | ocurre el error | se muestra un error recuperable, el borrador se conserva y no se crea una versión parcial |
| NEXO-SKILL-011 | se inspeccionan red, logs y flujo | se usa el módulo | no se instala ni ejecuta el contenido, no se registran datos sensibles y no se envían sin acción explícita |

## Preguntas para Andrés

1. ¿Qué contrato debe priorizarse: Agent Skills abierto, formato específico de Claude Code u otro destino?
2. ¿Confirmar como obligatorios purpose, activation e instructions, con ejemplos opcionales?
3. ¿Los límites propuestos de 64/1024 caracteres son correctos para el estándar que elijamos?
4. ¿Persistir proyectos y versiones desde la primera entrega, o exportar un archivo sin historial?
5. ¿Las variantes de descripción requieren IA y se limitan a cinco como en el artefacto?

## Dependencias y riesgos

- No aprobar construcción hasta responder compatibilidad de formato y persistencia.
- Validar límites contra el estándar elegido; los límites aquí son propuesta, no hechos universales.
- Si se conserva historial, definir propietario y esquema antes de migrar la base.
- La validación YAML debe manejar comillas, saltos de línea, dos puntos, Unicode y texto que parezca frontmatter.
