# SPEC-PROMPT-002: Espacio de trabajo persistente del creador

**Estado:** implementada y verificada
**Prioridad:** alta
**Versión:** 0.1

## Relación con otras especificaciones

- Se apoya en `SPEC-FOUNDATION-001` para dominio, persistencia, configuración y shell de Next.js.
- Prepara `SPEC-PROMPT-001`, que añadirá análisis, preguntas dinámicas, refinamiento y proveedor de IA.

## Problema

La fundación ya puede persistir proyectos y versiones a nivel de dominio, pero el usuario todavía no tiene una pantalla funcional para crear un proyecto de prompt, conservar su texto original y revisar cambios sin perder versiones anteriores.

## Objetivo

Entregar el primer flujo usable de Nexo: crear un proyecto de prompt, guardar su texto base como versión inicial, modificarlo sin destrucción y recuperar el trabajo después de recargar.

## Alcance

- Pantalla de creación con nombre del proyecto y prompt base.
- Validación de campos obligatorios con mensajes claros.
- Creación persistente de `PromptProject` y versión manual inicial.
- Pantalla de trabajo del proyecto con texto base, versión activa y lista de versiones.
- Edición manual del contenido de la versión activa.
- Guardado no destructivo: cada cambio confirmado crea una nueva `PromptVersion`.
- Recuperación del proyecto mediante una ruta identificable.
- Estados visibles de carga, guardado, éxito y error recuperable.
- Interfaz inicial coherente con la revisión UX: explica qué hacer, distingue texto base de versiones y no muestra módulos aún no disponibles como si funcionaran.

## Fuera de alcance

- Análisis automático con IA.
- Preguntas dinámicas y las siete secciones del artefacto.
- Integración con Anthropic, OpenAI, Google u otro proveedor.
- Marcadores `[DATO: ...]`, técnicas, diagnóstico, variantes o refinamiento asistido.
- Autenticación, sesiones y filtrado real por propietario.
- Skills, Informes, Balance, evaluación y colaboración.

## Flujo principal

1. El usuario entra al creador y selecciona crear un proyecto.
2. Introduce un nombre y un prompt base no vacío.
3. Confirma la creación.
4. Nexo guarda el proyecto y crea la versión manual `v1` con el contenido base.
5. La pantalla de trabajo muestra el texto base, la versión activa y el historial.
6. El usuario modifica el contenido y confirma guardar una nueva versión.
7. Nexo crea `v2`, conserva `v1` y muestra `v2` como activa.
8. El usuario recarga o vuelve a abrir la ruta del proyecto y recupera el historial.

## Reglas de negocio

- El nombre y el prompt base no pueden estar vacíos ni contener solo espacios.
- El texto base se conserva exactamente como lo introdujo el usuario, sin recortarlo internamente.
- La primera versión usa el contenido del prompt base y `source = manual`.
- Guardar cambios nunca modifica una versión existente.
- El historial se ordena por número ascendente y la versión activa se identifica claramente.
- Un error de guardado no debe borrar del formulario el contenido que el usuario estaba editando.
- La interfaz no debe presentar análisis IA disponible antes de existir un proveedor conectado.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-PROMPT-201 | el usuario entra por primera vez | observa la pantalla | entiende que debe crear un proyecto y qué dato necesita preparar |
| NEXO-PROMPT-202 | el nombre o el prompt base está vacío | intenta crear el proyecto | la creación se bloquea, el campo recibe un mensaje accionable y el texto introducido se conserva |
| NEXO-PROMPT-203 | el nombre y el prompt base son válidos | confirma crear | se persiste un proyecto y una versión `v1` manual con el contenido base exacto |
| NEXO-PROMPT-204 *(reemplazado por NEXO-PROMPT-602 y 606)* | existe un proyecto con `v1` | abre la pantalla de trabajo | ve el texto base, la versión activa y el historial de versiones |
| NEXO-PROMPT-205 *(reemplazado por NEXO-PROMPT-601 a 603)* | existe una versión activa | modifica su contenido y confirma | se crea una versión nueva, la anterior permanece intacta y la nueva queda activa |
| NEXO-PROMPT-206 *(reemplazado por NEXO-PROMPT-602 y 606)* | existe un proyecto persistido | recarga o vuelve a abrir su ruta | recupera el proyecto y todas sus versiones guardadas |
| NEXO-PROMPT-207 | falla la persistencia | intenta guardar | ve un error recuperable y conserva el contenido local sin afirmar que se guardó |
| NEXO-PROMPT-208 | no hay proveedor de IA conectado | observa el espacio de trabajo | no se muestra una acción que prometa análisis real; se comunica que esa capacidad llegará después |
| NEXO-PROMPT-209 | se revisa el código | se inspeccionan dependencias | la UI usa casos de uso o rutas de aplicación y no accede directamente a Prisma desde componentes de presentación |

## Verificaciones requeridas

- typecheck y build de producción;
- pruebas unitarias de validación y creación de versiones;
- prueba de integración de creación, recuperación y versionado;
- prueba de recarga o navegación sobre una base persistida;
- comprobación de errores recuperables;
- revisión visual en Chrome de creación, trabajo e historial;
- revisión del diff por seguridad, secretos y separación de capas.

## Evidencia de implementación

Validación realizada por Codex el 2026-11-14:

- `npm run typecheck`: pasa.
- `npm test`: 115 pruebas unitarias pasan.
- `npm run test:integration`: 25 pruebas de integración pasan contra PostgreSQL.
- `npm run build`: compila las rutas `/`, `/prompts/new`, `/prompts/[projectId]` y `/api/health`.
- Revisión visual real en Chrome: creación, pantalla de trabajo, texto base, versión activa e historial visibles y comprensibles.
- `git diff --check`: pasa.

La evidencia detallada está en [prompt-workspace-validation.md](../../docs/audit/prompt-workspace-validation.md).

## Dependencias y pendientes

- La autenticación y el propietario real se mantienen fuera de esta tarea, pero las rutas deben quedar aisladas para poder añadirlos después.
- La decisión del proveedor inicial y el contrato de análisis pertenecen a una especificación posterior.
- El diseño de exportación y de nombres de proyectos se mantiene deliberadamente mínimo en este corte.
- La aplicación no debe exponerse a usuarios reales hasta añadir autenticación y autorización por propietario.
