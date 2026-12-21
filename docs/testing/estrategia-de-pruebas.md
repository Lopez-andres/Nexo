# Estrategia de pruebas de Nexo

**Actualizado:** 2026-12-21

## Capas

| Capa | Dónde | Qué comprueba | Comando |
|---|---|---|---|
| Unitarias | `tests/unit/` | Dominio, casos de uso, handlers, adaptadores con clientes simulados y reglas de arquitectura | `npm test` |
| Integración | `tests/integration/` | PostgreSQL real (Docker), migraciones y el SDK de Anthropic contra un servidor HTTP falso | `npm run test:integration` |
| Cobertura | `coverage/` (no se versiona) | Todas las pruebas con informe lcov y HTML | `npm run test:coverage` |
| Calidad estática | SonarQube local | Bugs, vulnerabilidades, hotspots, smells, duplicación y cobertura | ver abajo |
| Manual | `docs/audit/*-validation.md` | Recorridos de interfaz en navegador | — |

Cada prueba lleva en su nombre el criterio de aceptación que cubre (`NEXO-…`). El mapa completo está en `docs/audit/repo-audit-2026-12.md`.

## Mínimos de cobertura

`vitest.config.ts` falla si no se cumplen:

- Global: 60 % de líneas.
- `src/domain/**`: 90 % de líneas y 85 % de ramas.
- `src/application/**`: 90 % de líneas y 75 % de ramas.

Suben cuando se añadan pruebas de interfaz; no se bajan sin decisión explícita.

## Servidor Anthropic falso

`tests/support/fake-anthropic-server.ts` permite simular:

- escenarios `valid`, `invalid-json`, `invalid-schema`, `401`, `429`, `500` y `timeout`;
- una respuesta literal (`setRawText`), por ejemplo JSON dentro de un bloque de código;
- otro `stop_reason` (`setStopReason("max_tokens")`);
- leer `max_tokens` y si se pidió salida estructurada (`getMetadata().lastRequest`), sin guardar el contenido.

Así se prueba lo que suele romper con un modelo real sin usar una API key.

## SonarQube local

Requiere Docker. El servidor solo escucha en `127.0.0.1`.

```bash
docker start nexo-sonarqube || docker run -d --name nexo-sonarqube -p 127.0.0.1:9000:9000 sonarqube:community
```

1. Abre `http://127.0.0.1:9000`, entra y crea un token de análisis en *My Account → Security*. No lo guardes en el repositorio.
2. Genera la cobertura y analiza:

```bash
npm run test:coverage
```

```bash
docker run --rm --network host -e SONAR_HOST_URL=http://127.0.0.1:9000 -e SONAR_TOKEN=<token> -v "$PWD:/usr/src" sonarsource/sonar-scanner-cli -Dsonar.qualitygate.wait=true
```

La configuración está en `sonar-project.properties`.

## Pendiente

- **Pruebas de interfaz:** los componentes cliente (`src/app/**/*.tsx`) solo tienen revisión manual. Propuesta: Playwright contra `npm run dev` con PostgreSQL de pruebas y el servidor Anthropic falso, empezando por crear proyecto, guardar versión, copiar/descargar con `[DATO]` y confirmar una mejora.
- **Proveedor real:** la aceptación de `SPEC-AI-001` y `SPEC-PROMPT-005` necesita una API key local en `.env`.
- **CI:** ejecutar typecheck, pruebas, cobertura y build en cada pull request.
