# SPEC-AI-001: Análisis estructurado de prompts

**Estado:** aprobada para construcción; implementación parcial pendiente de aceptación real
**Prioridad:** alta
**Versión:** 0.1

## Relación con otras especificaciones

- Implementa la primera capacidad de `SPEC-PROMPT-001`.
- Se integra con el workspace persistente de `SPEC-PROMPT-002`.
- Sigue la decisión técnica de [ADR-004](../../docs/architecture/ADR-004-ai-provider.md).

## Problema

El usuario ya puede guardar y versionar un prompt, pero Nexo todavía no puede identificar qué información está presente, qué falta y qué debe preguntarse antes de refinarlo.

## Objetivo

Analizar la versión activa de un proyecto mediante un contrato de proveedor desacoplado, devolver un resultado estructurado validado y mostrarlo de forma comprensible sin inventar datos ni exponer razonamiento interno.

## Alcance

- Contrato de dominio `PromptAnalyzer` independiente de Anthropic.
- Adaptador Anthropic API para análisis de prompts.
- Configuración segura de `ANTHROPIC_API_KEY` y `ANTHROPIC_MODEL` en servidor.
- Validación estricta del resultado antes de persistirlo.
- Persistencia del análisis asociado al proyecto y a la versión analizada.
- Acción `Analizar prompt` desde el workspace.
- Vista de las siete secciones: rol, tarea, audiencia, contexto, tono, formato y ejemplos.
- Estado por sección: completa, falta o necesita aclaración.
- Pregunta y hasta cinco opciones contextualizadas para cada sección faltante o ambigua.
- Estados de carga, éxito, configuración ausente, proveedor no disponible y respuesta inválida.
- Registro de metadatos mínimos: proveedor, modelo, versión analizada y fecha.

## Fuera de alcance

- Reescritura automática del prompt.
- Selección de técnicas, diagnóstico o variantes.
- Exposición de cadena de pensamiento o instrucciones “Piensa paso a paso”.
- Conexión de cuentas personales de usuarios.
- Almacén multiusuario de API keys.
- Streaming de tokens.
- Evaluación con casos de prueba.

## Contrato de salida

El adaptador debe devolver un objeto equivalente a:

```text
PromptAnalysis
  id
  projectId
  sourceVersionId
  providerType = anthropic
  model
  language
  sections[7]
  createdAt

PromptAnalysisSection
  key = role | task | audience | context | tone | format | examples
  status = complete | missing | unclear
  text: string | null
  question: string | null
  options: string[]
```

Reglas del contrato:

- siempre deben aparecer las siete claves en orden estable;
- `complete` exige `text` no vacío;
- `missing` o `unclear` exige `question` no vacía;
- `options` contiene entre cero y cinco valores únicos;
- el resultado no puede agregar claves arbitrarias;
- si el modelo no puede determinar un dato, debe usar `missing` o `unclear`, nunca inventarlo;
- `language` debe representar el idioma predominante del prompt base.

## Flujo principal

1. El usuario abre un proyecto con una versión activa.
2. Selecciona `Analizar prompt`.
3. Nexo valida que exista una versión y carga la configuración del proveedor.
4. El adaptador envía el prompt al proveedor con instrucciones de salida estructurada.
5. Nexo valida el JSON contra el contrato de dominio.
6. Si es válido, persiste el análisis asociado a la versión y muestra sus siete secciones.
7. El usuario puede seleccionar una sección faltante para continuar en la siguiente especificación.

## Reglas de seguridad y privacidad

- La API key solo se lee en servidor y nunca llega al cliente.
- No se imprimen API keys, prompts completos ni respuestas completas en logs.
- Los errores visibles describen una acción de recuperación sin revelar detalles del proveedor.
- El texto del usuario se envía a Anthropic únicamente cuando el usuario solicita analizar.
- La interfaz debe indicar que el análisis usa un proveedor externo.
- No se solicita ni se muestra razonamiento privado del modelo.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-AI-001 | existe un proyecto con versión activa | el usuario solicita analizar | se usa el puerto interno del analizador y no un SDK desde la UI o el dominio |
| NEXO-AI-002 | `ANTHROPIC_API_KEY` y `ANTHROPIC_MODEL` están configuradas | el proveedor responde con JSON válido | se persiste un análisis asociado al proyecto y a la versión exacta |
| NEXO-AI-003 | el resultado es válido | termina el análisis | se muestran exactamente siete secciones en orden estable |
| NEXO-AI-004 | faltan datos | se muestra el análisis | cada sección faltante o ambigua incluye una pregunta accionable y opciones contextualizadas |
| NEXO-AI-005 | el modelo no conoce un dato | responde | el sistema marca la sección como faltante o ambigua y no inventa contenido |
| NEXO-AI-006 | el proveedor devuelve JSON inválido o esquema incorrecto | termina la operación | no se persiste el resultado, se conserva el workspace y se ofrece reintentar |
| NEXO-AI-007 | falta la configuración o el proveedor no responde | el usuario analiza | aparece un error accionable, no se filtra la API key y el prompt permanece disponible |
| NEXO-AI-008 | el análisis se genera | se inspeccionan instrucciones y resultado | no se exige ni se muestra cadena de pensamiento; se usan criterios de verificación observables |
| NEXO-AI-009 | el usuario vuelve a abrir el proyecto | recarga la pantalla | el último análisis persistido aparece asociado a su versión de origen |
| NEXO-AI-010 | se ejecutan pruebas | se inspecciona el código | ningún log de error contiene el prompt completo, la respuesta completa o la API key |

## Verificaciones requeridas

- typecheck y build;
- pruebas unitarias del contrato y validador;
- pruebas del adaptador con respuestas simuladas, sin red;
- prueba de respuesta inválida y error de proveedor;
- prueba de ausencia de configuración sin filtrar secretos;
- integración de persistencia del análisis;
- prueba manual en Chrome con API key real solo si Andrés la configura localmente;
- revisión del diff y de dependencias nuevas.

## Estado de implementación

El contrato, el adaptador, la persistencia, la acción y la interfaz están implementados y pasan
las pruebas simuladas. La aceptación final permanece pendiente hasta comprobar una llamada real
con una API key configurada y repetir la revisión visual completa.

La evidencia actual está en [ai-analysis-validation.md](../../docs/audit/ai-analysis-validation.md).

## Proveedor local para uso personal (ADR-007)

Aprobado por Andrés el 2026-12-22. No cambia el contrato del análisis ni de las operaciones de mejora.

- **NEXO-AI-011:** con `AI_PROVIDER=claude-code`, el análisis, las operaciones de mejora y el creador de skills usan el CLI local `claude` con la sesión del equipo. No exigen `ANTHROPIC_API_KEY`. Sin esa variable, el comportamiento es el de ADR-004.
- **NEXO-AI-012:** el subproceso:
  - no recibe credenciales de API;
  - no tiene herramientas, CLAUDE.md, plugins, hooks ni MCP;
  - recibe el texto por la entrada estándar;
  - termina por tiempo límite.
- **NEXO-AI-013:** si el CLI no existe, no tiene sesión, alcanza el límite de uso o devuelve algo inválido, Nexo muestra el error recuperable correspondiente. No registra contenido del usuario ni salida del CLI.
- **NEXO-AI-014:** el modo es solo para uso personal y local. No se ofrece a otras personas ni se usan credenciales de claude.ai de terceros.

## Pendientes

- Definir el modelo por defecto concreto y sus límites de coste.
- Diseñar `ProviderConnection` persistente para que cada usuario conecte su proveedor.
- Reescritura como operación separada y versionada: hecha para el borrador guiado (SPEC-UI-001).
