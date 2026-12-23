# SPEC-FOUNDATION-001: Fundación ejecutable de Nexo

**Estado:** implementada y verificada
**Prioridad:** crítica
**Versión:** 0.1

## Problema

Nexo tiene contexto, decisiones y especificaciones, pero aún no posee una aplicación ejecutable sobre la que Claude Code pueda construir los módulos de producto. Empezar directamente por una pantalla del creador de prompts produciría acoplamiento y dejaría la persistencia y los proveedores para una reescritura posterior.

## Objetivo

Crear una fundación mínima, ejecutable y extensible para que Nexo pueda construir el creador de prompts como primer flujo vertical sin depender de almacenamiento local ni de una integración directa con un proveedor concreto.

## Alcance

1. Inicializar una aplicación web TypeScript según [ADR-002](../../docs/architecture/ADR-002-initial-stack.md).
2. Definir configuración de entorno segura para desarrollo, pruebas y producción.
3. Crear los contratos de dominio para `User`, `PromptProject`, `PromptVersion` y `ProviderConnection`.
4. Crear puertos/interfaces para persistencia de proyectos y para el proveedor de IA.
5. Crear el modelo persistente inicial para usuarios, proyectos y versiones, con migraciones reproducibles.
6. Crear una pantalla de shell de Nexo que indique claramente que el creador de prompts será el primer módulo.
7. Añadir una comprobación de salud de la aplicación y una prueba mínima de lectura/escritura del repositorio de proyectos.
8. Documentar cómo ejecutar, probar y migrar el proyecto localmente.

## Fuera de alcance

- Implementar el análisis o reescritura real con IA.
- Integrar Claude, OpenAI, Gemini u otro proveedor concreto.
- Implementar autenticación completa, recuperación de contraseña o gestión de sesiones.
- Construir Skills, Informes, Balance o evaluación automática.
- Incluir secretos, claves reales o datos del Vault.
- Implementar colaboración o compartir proyectos.

## Actores

- Usuario propietario del proyecto.
- Aplicación Nexo.
- Repositorio persistente de proyectos.
- Proveedor de IA representado únicamente por un contrato.

## Modelo conceptual inicial

```text
User
  id
  email
  createdAt

PromptProject
  id
  ownerId
  name
  baseText
  createdAt / updatedAt

PromptVersion
  id
  projectId
  number
  content
  source
  createdAt

ProviderConnection
  id
  ownerId
  providerType
  displayName
  secretReference
  createdAt / updatedAt
```

`secretReference` no debe contener una clave en texto plano. El mecanismo concreto de secretos queda como dependencia de seguridad y no se resuelve con valores falsos en el repositorio.

## Reglas de negocio

- Un proyecto pertenece a un usuario propietario.
- Un proyecto conserva su texto base y no lo reemplaza al crear nuevas versiones.
- El número de versión es incremental dentro del proyecto.
- Una versión no se edita destructivamente: una modificación crea una nueva versión.
- El dominio no importa SDKs de proveedores de IA.
- La aplicación debe fallar de forma explícita si falta configuración requerida; no debe usar credenciales simuladas como si fueran reales.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-FOUNDATION-001 | el repositorio recién clonado tiene las dependencias instaladas | se ejecuta el comando documentado de desarrollo | la aplicación inicia sin credenciales reales |
| NEXO-FOUNDATION-002 | la aplicación está iniciada | se consulta el endpoint de salud | responde éxito e indica el estado de la aplicación sin revelar secretos |
| NEXO-FOUNDATION-003 | existe un usuario y un proyecto | se crea una versión | la versión queda relacionada con el proyecto y conserva el texto base |
| NEXO-FOUNDATION-004 *(reemplazado por NEXO-PROMPT-601 a 603)* | existe una versión guardada | el usuario modifica su contenido | se crea otra versión y la anterior permanece recuperable |
| NEXO-FOUNDATION-005 | el código de dominio se ejecuta en pruebas | se inspeccionan sus dependencias | no importa directamente un SDK de proveedor de IA ni una API key |
| NEXO-FOUNDATION-006 | falta una variable de configuración requerida | se inicia una operación que la necesita | se muestra un error accionable y no se registra el valor secreto |
| NEXO-FOUNDATION-007 | un desarrollador nuevo abre el proyecto | consulta la documentación de inicio | puede instalar, iniciar, probar y migrar la aplicación siguiendo instrucciones reproducibles |
| NEXO-FOUNDATION-008 | se revisa la interfaz inicial | el usuario entra por primera vez | entiende que Nexo comienza con el creador de prompts y cuál es el siguiente paso |

## Verificaciones requeridas

- comprobación estática de TypeScript;
- pruebas unitarias del modelo y repositorio;
- prueba de endpoint de salud;
- prueba de migración en una base de datos de prueba;
- revisión de secretos y variables de entorno;
- revisión del diff por seguridad y mantenibilidad.

## Evidencia de implementación

Validación realizada por Codex el 2026-11-14:

- `npm run typecheck`: pasa.
- `npm test`: 57 pruebas unitarias pasan.
- `npm run test:integration`: 18 pruebas de integración pasan contra PostgreSQL.
- `npm run build`: compilación de producción pasa.
- `GET /api/health`: responde `200` con `status: ok` y la base `up`.
- Revisión visual en Chrome: la pantalla inicial comunica Nexo, el creador de prompts y el siguiente paso.
- `git diff --check`: pasa.

La evidencia detallada y las limitaciones de entorno están en [foundation-validation.md](../../docs/audit/foundation-validation.md).

## Riesgos y pendientes

- Confirmar ADR-002 antes de crear el scaffold.
- Decidir autenticación y gestión de secretos antes de exponer proyectos a usuarios reales.
- Decidir el proveedor inicial y completar el contrato antes de implementar análisis con IA.
- Revisar si el modelo `ProviderConnection` debe separar conexión configurada de credencial almacenada.
- Repetir `npm audit` en un entorno con acceso al registro de npm; la ejecución local no pudo consultar `registry.npmjs.org` por una limitación de red.
