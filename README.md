<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/portada-oscuro.png">
  <img src="docs/images/portada-claro.png" alt="Nexo: de una idea suelta a un prompt completo o una skill lista para usar" width="100%">
</picture>

[![CI](https://github.com/Lopez-andres/Nexo/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Lopez-andres/Nexo/actions/workflows/ci.yml)
[![Licencia Apache 2.0](https://img.shields.io/badge/licencia-Apache--2.0-0c6647)](LICENSE)
[![Node.js 22.12 o superior](https://img.shields.io/badge/Node.js-22.12%2B-0c6647)](https://nodejs.org/es/download)

**[Instalación](#instalación)** · **[Conectar la IA](#conecta-la-ia)** · **[Cómo funciona](#cómo-funciona)** · **[Documentación](#documentación)** · **[Contribuir](CONTRIBUTING.md)**

</div>

Escribes lo que necesitas en una línea. Nexo detecta qué falta, te lo pregunta con opciones y escribe el resultado
contigo. Es de código abierto y funciona en tu equipo, con tu propia IA.

<div align="center">
  <img src="docs/images/demo.gif" alt="Recorrido: escribir la idea, responder siete pasos y obtener el prompt terminado" width="860">
</div>

## Qué puedes crear

<table>
  <tr>
    <th width="50%">Prompts</th>
    <th width="50%">Agent Skills</th>
  </tr>
  <tr>
    <td><img src="docs/images/prompt-terminado.png" alt="Prompt terminado, con rol, tarea, audiencia, contexto, tono, formato y ejemplos"></td>
    <td><img src="docs/images/skill-terminada.png" alt="Skill terminada, con su archivo SKILL.md y las carpetas donde instalarla"></td>
  </tr>
  <tr>
    <td valign="top">Siete secciones, de rol a ejemplos. Respondes u omites cada una, ajustas el texto y lo copias o lo descargas. Se guardan los últimos 10.</td>
    <td valign="top">Un <code>SKILL.md</code> con las prácticas de Claude Code, Codex, Google Antigravity u otra herramienta. No se guarda: lo descargas al terminar.</td>
  </tr>
</table>

## Instalación

### Antes de empezar

| Necesitas | Para qué | Comprueba que lo tienes |
|---|---|---|
| [Git](https://git-scm.com/downloads) | Descargar Nexo | `git --version` |
| [Node.js 22.12 o superior](https://nodejs.org/es/download) | Ejecutar Nexo | `node --version` |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/), abierto | La base de datos | `docker info` |

Probado en macOS y, en cada cambio, en Linux. En Windows todavía no se ha probado.

### 1. Descarga Nexo

```bash
git clone https://github.com/Lopez-andres/Nexo.git nexo
cd nexo
npm install
```

### 2. Prepara la configuración y la base de datos

```bash
cp .env.example .env
docker compose up -d --wait db
npm run db:deploy
```

### 3. Ábrelo

```bash
npm run dev
```

Entra en **<http://localhost:3000>**. Verás el creador de prompts; solo responde en tu equipo y no pide cuenta.

### Conecta la IA

Sin IA, Nexo abre pero no puede analizar. Elige una opción, edita `.env` y reinicia `npm run dev`.

<table>
  <tr>
    <th width="50%">API de Anthropic</th>
    <th width="50%">Claude Code en tu equipo</th>
  </tr>
  <tr>
    <td valign="top">

Pagas por uso, con una clave de la [consola de Claude](https://platform.claude.com/).

```ini
ANTHROPIC_API_KEY="tu-clave"
ANTHROPIC_MODEL="claude-sonnet-5-6"
```

</td>
    <td valign="top">

Gasta el cupo de tu plan de Claude. Necesitas [Claude Code](https://code.claude.com/docs/en/quickstart) con la sesión iniciada.

```ini
AI_PROVIDER="claude-code"
CLAUDE_CODE_MODEL="sonnet"
```

</td>
  </tr>
</table>

> [!NOTE]
> Usa Claude Code solo para ti y en tu equipo. Las [condiciones de Anthropic](https://code.claude.com/docs/en/legal-and-compliance)
> piden API key a las aplicaciones de terceros y no aclaran este caso; si tienes dudas, usa la API
> ([ADR-007](docs/architecture/ADR-007-claude-code-local-provider.md)).

### ¿Usas Mac? Ábrelo con un clic

```bash
./scripts/mac/install.sh
```

Crea **Nexo.app** en Aplicaciones y un atajo en el Escritorio: abre Nexo en su ventana y lo apaga todo al cerrarla.
Mira los requisitos y cómo gastar menos memoria en la [guía de macOS](docs/guia/macos.md).

### Si algo falla

<details>
<summary><b>No conecta con Docker</b></summary>

Abre Docker Desktop, espera a que termine de arrancar y repite `docker compose up -d --wait db`.
</details>

<details>
<summary><b>El puerto 5432 está ocupado</b></summary>

Ya tienes otro PostgreSQL en marcha. Ciérralo, o crea en él las bases `nexo` y `nexo_test` y ajusta las dos URL de `.env`
([configuración](docs/guia/configuracion.md#base-de-datos-local-con-docker)).
</details>

<details>
<summary><b>El análisis no está configurado</b></summary>

Falta [conectar la IA](#conecta-la-ia). Si ya editaste `.env`, reinicia `npm run dev`. Con Claude Code, ejecuta `claude` en una
terminal y comprueba que tienes la sesión iniciada.
</details>

<details>
<summary><b>No sé si la base de datos responde</b></summary>

Abre <http://localhost:3000/api/health>. Debe decir `"database":"up"`. Si no, repite el paso 2.
</details>

<details>
<summary><b>Quiero actualizar Nexo</b></summary>

```bash
git pull
npm install
npm run db:deploy
```
</details>

¿Sigue sin funcionar? [Abre un issue](https://github.com/Lopez-andres/Nexo/issues/new/choose).

## Cómo funciona

```mermaid
flowchart LR
    idea["Tu idea<br/>en una línea"] --> analisis["La IA detecta<br/>qué falta"]
    analisis --> pasos["Eliges opciones<br/>u omites"]
    pasos --> texto["La IA escribe<br/>el texto"]
    texto --> ajuste["Ajustas<br/>o deshaces"]
    ajuste --> fin["Copias<br/>o descargas"]
```

Por dentro es una sola aplicación web por capas. La IA y la base de datos se conectan por contratos internos, así que
cambiar de proveedor no toca la lógica.

```mermaid
flowchart LR
    ui["Pantallas<br/>Next.js y React"] --> casos["Casos de uso"]
    casos --> dominio["Reglas y contratos"]
    datos["Prisma y PostgreSQL"] -. cumple .-> dominio
    api["API de Anthropic"] -. cumple .-> dominio
    cli["Claude Code local"] -. cumple .-> dominio
```

**Tus datos.** Los prompts se guardan en tu base de datos. Al analizar o escribir, tu texto se envía al proveedor de IA que
configuraste. Los registros de la IA guardan el tipo de error, nunca tu texto.

## Documentación

| Quiero… | Documento |
|---|---|
| Cambiar variables, base de datos o pedir cuenta de Google | [Configuración](docs/guia/configuracion.md) |
| Usarlo como aplicación de Mac | [macOS](docs/guia/macos.md) |
| Entender el código, las pruebas y las migraciones | [Desarrollo](docs/guia/desarrollo.md) |
| Publicarlo en AWS Amplify | [Despliegue](docs/guia/despliegue.md) |
| Saber qué hace cada módulo y por qué | [Especificaciones](specs/README.md) y [decisiones](docs/architecture/decisions.md) |
| Conocer el estado del producto | [Contexto](docs/product/context.md) |

## Contribuir

Los errores, ideas y cambios son bienvenidos. Empieza por la [guía para contribuir](CONTRIBUTING.md). Para avisar de una
vulnerabilidad, sigue la [política de seguridad](SECURITY.md) y no abras un issue público.

## Licencia

[Apache 2.0](LICENSE)
