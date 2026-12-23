# Nexo

Suite web para crear, refinar y reutilizar prompts y Agent Skills.

Este repositorio empezó como una reconstrucción documentada del artefacto recuperado
de Claude. Las funcionalidades se construyen a partir de especificaciones aprobadas.

## Estado

- Fundación ejecutable ([SPEC-FOUNDATION-001](specs/foundation/SPEC.md)): aplicación web,
  configuración de entorno, contratos de dominio y persistencia con PostgreSQL.
- Espacio de trabajo del creador de prompts
  ([SPEC-PROMPT-002](specs/prompt-creator/SPEC-PROMPT-002.md)): crear un proyecto, editarlo y
  guardar cada cambio como una versión nueva.
- Análisis estructurado ([SPEC-AI-001](specs/ai/SPEC-AI-001.md)): adaptador Anthropic con pruebas
  HTTP simuladas; la validación final con API key real y la revisión visual completa siguen pendientes.
- Borrador guiado ([SPEC-PROMPT-003](specs/prompt-creator/SPEC-PROMPT-003.md)): decisiones
  persistidas y generación determinista de versiones.
- Copiar y descargar ([SPEC-PROMPT-004](specs/prompt-creator/SPEC-PROMPT-004.md)): implementado y aceptado técnicamente en la revisión de NEXT-001.
- Diagnóstico, técnicas, variantes y ajuste libre
  ([SPEC-PROMPT-005](specs/prompt-creator/SPEC-PROMPT-005.md)): implementados con el proveedor Anthropic configurado; solo se guarda una versión tras confirmación explícita. La aceptación con proveedor real y revisión técnica de Claude están pendientes.

Todavía no hay autenticación, conexiones de proveedor por usuario ni módulo de Skills.
La evaluación y comparación de versiones siguen descritas en [`SPEC-EVAL-001`](specs/evaluation/SPEC-EVAL-001.md). Informes fue retirado del producto y
`SPEC-REPORT-001` está `superseded`.

Base técnica según [ADR-002](docs/architecture/ADR-002-initial-stack.md): TypeScript, Next.js,
PostgreSQL y Prisma.

Las conexiones de proveedor por usuario no están decididas; [ADR-006](docs/architecture/ADR-006-provider-connections-draft.md)
es solo un borrador de alternativas. La aplicación todavía usa un propietario local sin autenticación.

## Requisitos

- Node.js 20.19 o superior (probado con Node 26) y npm.
- PostgreSQL 17 o compatible. La forma más simple es Docker con Docker Compose.

## Instalación

```bash
git clone <url-del-repositorio> nexo
cd nexo
npm install          # instala dependencias y genera el cliente Prisma (postinstall)
cp .env.example .env # configuración local; nunca se versiona
```

`npm install` no necesita base de datos ni credenciales.

## Configuración

Las variables se documentan en [`.env.example`](.env.example).

| Variable | Uso | Obligatoria |
|---|---|---|
| `DATABASE_URL` | Base de datos de desarrollo o producción. | Para persistencia y migraciones. La aplicación inicia sin ella. |
| `TEST_DATABASE_URL` | Base exclusiva de pruebas de integración. Su nombre debe terminar en `_test` porque las pruebas borran su contenido. | Solo para `npm run test:integration`. |
| `ANTHROPIC_API_KEY` | Credencial de Anthropic API para analizar y mejorar prompts. Solo servidor. | Para acciones de IA. |
| `ANTHROPIC_MODEL` | Identificador del modelo que usará el adaptador. Solo servidor. | Para acciones de IA. |
| `ANTHROPIC_BASE_URL` | URL opcional para un proxy o servidor de pruebas. | No. |

Reglas:

- Si falta una variable, la operación que la necesita falla con un mensaje que indica qué
  variable definir. El mensaje nunca incluye el valor.
- No hay valores por defecto que simulen credenciales. El repositorio no contiene claves de
  proveedores de IA.
- La sesión de Claude Code y Claude Pro no sustituyen una API key de Anthropic. La key se lee
  únicamente en el servidor y nunca se envía al navegador.

### Base de datos local con Docker

```bash
docker compose up -d --wait db
```

Levanta PostgreSQL 17 en `127.0.0.1:5432` con dos bases: `nexo` (desarrollo) y `nexo_test`
(pruebas). Solo escucha en localhost y usa autenticación `trust` para no versionar
contraseñas. **Esta configuración es solo para desarrollo local.**

Si usas otro PostgreSQL, crea dos bases y ajusta las URL de `.env`.

## Desarrollo

```bash
docker compose up -d --wait db   # si usas la base local
npm run db:deploy                # aplica las migraciones a DATABASE_URL
npm run dev                      # http://localhost:3000 (solo desde este equipo)
```

La aplicación también inicia sin base de datos. En ese caso la salud lo indica como
`not_configured`.

### Rutas de la aplicación

| Ruta | Qué hace |
|---|---|
| `/` | Entrada: explica el primer paso y enlaza a la creación. |
| `/prompts/new` | Crea un proyecto con nombre y prompt base. Guarda el proyecto y su versión `v1`. |
| `/prompts/<id>` | Espacio de trabajo: texto base, versión activa e historial. Guardar crea una versión nueva. También permite analizar la versión activa con Anthropic cuando la configuración está completa; el resultado se guarda asociado a esa versión. |

Estas rutas necesitan la base de datos. Sin autenticación todavía, todos los proyectos
pertenecen a un único usuario de espacio local (`espacio-local@nexo.invalid`) que se crea
solo, y cualquiera que conozca la dirección de un proyecto puede abrirlo. **No expongas la
aplicación a otras personas hasta que exista autenticación.**

### Comprobación de salud

```bash
curl http://localhost:3000/api/health
```

```json
{"status":"ok","service":"nexo","timestamp":"…","checks":{"database":"up"}}
```

- Responde `200` mientras la aplicación esté en marcha.
- `status` es `ok` si todas las dependencias responden, o `degraded` si alguna falla.
- `checks.database` puede valer `up`, `down`, `not_configured` o `misconfigured`.
- Nunca incluye URLs, valores de configuración ni mensajes internos de error.

## Pruebas

| Comando | Qué verifica | Necesita base de datos |
|---|---|---|
| `npm run typecheck` | Comprobación estática de TypeScript. | No |
| `npm test` | Pruebas unitarias: dominio, servicio de proyectos, acciones del creador (validación, versionado y fallos de persistencia), contrato del repositorio en memoria, configuración, salud y separación de capas. | No |
| `npm run test:integration` | Repositorio PostgreSQL (mismo contrato), creación, versionado y recuperación del espacio de trabajo, concurrencia, migraciones y salud con base real. | Sí (`TEST_DATABASE_URL`) |
| `npm run test:all` | Las dos suites anteriores. | Sí |
| `npm run build` | Compilación de producción de Next.js. | No |

### Análisis con IA

El botón `Analizar prompt` usa Anthropic API mediante un adaptador interno y solicita una salida
estructurada con las siete secciones de Nexo. Sin `ANTHROPIC_API_KEY` o `ANTHROPIC_MODEL`, la
aplicación sigue funcionando y muestra un error accionable sin modificar el proyecto.

Para probarlo localmente, define ambas variables en `.env` del servidor y reinicia `npm run dev`.
No uses la sesión de Claude Code ni una suscripción Claude Pro como si fueran una API key.

Antes de cada ejecución, `npm run test:integration` **borra el esquema de la base de pruebas
y aplica todas las migraciones desde cero**. Así se comprueba que las migraciones son
reproducibles y que el esquema resultante coincide con `prisma/schema.prisma`. Por seguridad,
se niega a ejecutarse si el nombre de la base no termina en `_test`.

## Migraciones

El esquema vive en [`prisma/schema.prisma`](prisma/schema.prisma) y las migraciones
versionadas en [`prisma/migrations/`](prisma/migrations).

| Comando | Uso |
|---|---|
| `npm run db:deploy` | Aplica las migraciones pendientes (desarrollo, CI y producción). |
| `npm run db:status` | Muestra las migraciones aplicadas y las pendientes. |
| `npm run db:migrate -- --name <cambio>` | **Solo desarrollo**: crea una migración nueva a partir de los cambios en `schema.prisma` y la aplica. |
| `npm run db:generate` | Regenera el cliente Prisma en `src/generated/prisma` (no se versiona). |

Para crear una migración: edita `schema.prisma`, ejecuta `npm run db:migrate -- --name <cambio>`,
revisa el SQL generado, ejecuta `npm run test:integration` y versiona la carpeta nueva.

## Estructura

```text
src/
  domain/            Entidades, reglas y puertos. Sin dependencias externas.
    ports/           Contratos de persistencia y del proveedor de IA.
  application/       Casos de uso (PromptProjectService).
  infrastructure/    Adaptadores: Prisma/PostgreSQL y repositorio en memoria.
    composition.ts   Único punto donde la aplicación conecta casos de uso con Prisma.
  config/            Lectura y validación de variables de entorno.
  health/            Lógica de la comprobación de salud.
  app/               Next.js: entrada, creador de prompts (/prompts) y /api/health.
                     No importa Prisma: usa los casos de uso mediante composition.ts.
prisma/              Esquema y migraciones.
tests/               Pruebas unitarias, de integración y contratos compartidos.
```

## Documentación

- [Contexto del producto](docs/product/context.md)
- [Auditoría del artefacto recuperado](docs/audit/recovered-artifact.md)
- [Metodología de especificaciones](docs/workflow/specification-method.md)
- [Flujo SDD](docs/workflow/sdd.md)
- [Decisiones de arquitectura](docs/architecture/decisions.md)
- [Especificaciones](specs/README.md)

## Roles de trabajo

- Claude: liderazgo técnico, arquitectura, especificaciones, planificación y aceptación técnica.
- Codex: construcción, pruebas, revisión del diff y reporte de implementación.
- Andrés: decisiones de producto y aprobación de cambios de alcance.
