# SPEC-SKILL-001: Creador de Agent Skills

**Estado:** propuesta
**Prioridad:** alta
**Versión:** 0.1

## Problema

El usuario tiene una idea de capacidad reutilizable, pero necesita convertirla en un `SKILL.md` claro, activable y compatible con herramientas de IA.

## Objetivo

Guiar la definición de propósito, activadores, instrucciones, formato, ejemplos y restricciones, y producir un borrador validable.

## Alcance comprobado del artefacto

- Flujo guiado por secciones.
- Frontmatter con `name` y `description`.
- Técnicas para ejemplos, checklist, validación, plantilla, divulgación progresiva y scripts.
- Validación del formato y variantes de descripción.

## Fuera de alcance de esta versión

- Instalación automática de skills en cuentas externas.
- Ejecución de scripts generados.
- Verificación de activación contra modelos reales.

## Criterios de aceptación preliminares

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-SKILL-001 | existe una idea de skill | el usuario la analiza | el sistema separa propósito, activadores, instrucciones, formato, ejemplos y restricciones |
| NEXO-SKILL-002 | falta información | el análisis termina | el sistema pregunta solo por datos necesarios y ofrece opciones adaptadas |
| NEXO-SKILL-003 | se genera un borrador | termina la generación | el frontmatter cumple las reglas definidas y el cuerpo conserva las secciones resueltas |
| NEXO-SKILL-004 | el usuario valida una skill | solicita descargarla | se entrega el contenido sin modificarlo silenciosamente |

## Preguntas abiertas

- ¿Qué estándar de skills se soportará como contrato principal?
- ¿Qué validaciones serán bloqueantes y cuáles solo advertencias?
- ¿Se mantendrá compatibilidad específica con Claude Code o se priorizará el estándar abierto?
