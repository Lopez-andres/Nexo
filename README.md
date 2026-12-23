# Nexo

Suite web para crear, refinar y reutilizar prompts y Agent Skills.

Este repositorio empezó como una reconstrucción documentada del artefacto recuperado
de Claude. Las funcionalidades se construyen a partir de especificaciones aprobadas.

## Estado

- **Prompts** ([SPEC-PROMPT-006](specs/prompt-creator/SPEC-PROMPT-006.md)): la IA analiza tu prompt, pregunta
  lo que falta con opciones y lo escribe. Cada prompt tiene un solo texto, que se guarda solo. Se conservan
  los últimos 10. Un control escribe en el prompt el límite de palabras de la respuesta
  ([SPEC-PROMPT-007](specs/prompt-creator/SPEC-PROMPT-007.md)).
- **Skills** ([SPEC-SKILL-001](specs/skills-creator/SPEC.md) y [002](specs/skills-creator/SPEC-SKILL-002.md)):
  opciones para cada parte y un `SKILL.md` con las prácticas de Claude Code, Codex, Google Antigravity u otra
  herramienta. No se guarda: se descarga.
- **Interfaz** ([SPEC-UI-001](specs/ui/SPEC-UI-001.md) y [002](specs/ui/SPEC-UI-002.md)): todo en una pantalla,
  con sonidos y carga que se pueden silenciar o reducir.
- **IA** ([SPEC-AI-001](specs/ai/SPEC-AI-001.md)): API de Anthropic o, solo para uso personal en tu equipo, el
  Claude Code que ya tengas instalado ([ADR-007](docs/architecture/ADR-007-claude-code-local-provider.md)).

Todavía no hay autenticación ni conexiones de proveedor por usuario. Informes fue retirado del producto y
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
| `ANTHROPIC_API_KEY` | Credencial de Anthropic API. Solo servidor. | Para la IA, salvo con `AI_PROVIDER=claude-code`. |
| `ANTHROPIC_MODEL` | Identificador del modelo que usará el adaptador. Solo servidor. | Igual que la anterior. |
| `ANTHROPIC_BASE_URL` | URL opcional para un proxy o servidor de pruebas. | No. |
| `AI_PROVIDER` | `claude-code` usa el Claude Code instalado en tu equipo, con tu propia cuenta y sin API key. Solo uso personal. | No. |
| `CLAUDE_CODE_BIN`, `CLAUDE_CODE_MODEL` | Ruta del ejecutable y modelo de Claude Code. | No. |

Reglas:

- Si falta una variable, la operación que la necesita falla con un mensaje que indica qué
  variable definir. El mensaje nunca incluye el valor.
- No hay valores por defecto que simulen credenciales. El repositorio no contiene claves de
  proveedores de IA.
- La API key se lee únicamente en el servidor y nunca se envía al navegador.
- Una cuenta de Claude Pro o Max no es una API key. Solo sirve con `AI_PROVIDER=claude-code`, en tu
  equipo y para ti: para atender a otras personas hace falta una API key ([ADR-007](docs/architecture/ADR-007-claude-code-local-provider.md)).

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
| `/prompts` | Entrada: prompt base e historial por fecha con los últimos 10. `/` lleva aquí. |
| `/prompts/<id>` | Estudio de un prompt: preguntas a la izquierda y su texto, que se guarda solo, a la derecha. |
| `/skills` | Creador de skills. No usa la base de datos. |

Las rutas de prompts necesitan la base de datos. Sin autenticación todavía, todos los prompts
pertenecen a un único usuario de espacio local (`espacio-local@nexo.invalid`) que se crea
solo, y cualquiera que conozca la dirección de un prompt puede abrirlo. **No expongas la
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
| `npm test` | Pruebas unitarias: dominio, casos de uso, sesiones de prompts y skills, acciones del servidor, contrato del repositorio en memoria, configuración, salud y separación de capas. | No |
| `npm run test:integration` | Repositorio PostgreSQL (mismo contrato), límite de 10 prompts, muchas peticiones a la vez, migraciones y salud con base real. | Sí (`TEST_DATABASE_URL`) |
| `npm run test:all` | Las dos suites anteriores. | Sí |
| `npm run test:e2e` | Recorridos en Chrome contra la versión compilada, con un proveedor de IA simulado. Incluye unas semillas Monkey. | Sí |
| `npm run test:monkey` | Uso al azar más largo: `MONKEY_SEED=42 MONKEY_ACTIONS=1000 npm run test:monkey`. | Sí |
| `npm run build` | Compilación de producción de Next.js. | No |

### Análisis con IA

Prompts y Skills usan el proveedor configurado mediante un adaptador interno y piden una salida
estructurada. Sin proveedor, la aplicación sigue funcionando y muestra un error que explica qué falta,
sin perder lo escrito.

Para probarlo localmente, define en `.env` la API key y el modelo, o `AI_PROVIDER="claude-code"`, y
reinicia `npm run dev`. Las pruebas usan siempre un proveedor simulado.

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
  application/       Casos de uso de prompts y skills.
  infrastructure/    Adaptadores: Prisma/PostgreSQL y repositorio en memoria.
    composition.ts   Único punto donde la aplicación conecta casos de uso con Prisma.
  config/            Lectura y validación de variables de entorno.
  health/            Lógica de la comprobación de salud.
  app/               Next.js: prompts, skills, /api/ai (llamadas a la IA) y /api/health.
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
