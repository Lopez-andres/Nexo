# Estrategia de pruebas de Nexo

**Actualizado:** 2026-12-21

## Capas

| Capa | Dónde | Qué comprueba | Comando |
|---|---|---|---|
| Unitarias | `tests/unit/` | Dominio, casos de uso, handlers, adaptadores con clientes simulados y reglas de arquitectura | `npm test` |
| Integración | `tests/integration/` | PostgreSQL real (Docker), migraciones y el SDK de Anthropic contra un servidor HTTP falso | `npm run test:integration` |
| Interfaz (E2E) | `tests/e2e/` | Recorridos reales en Chrome contra `next dev`, PostgreSQL de pruebas y el servidor Anthropic falso | `npm run test:e2e` |
| Cobertura | `coverage/` (no se versiona) | Todas las pruebas con informe lcov y HTML | `npm run test:coverage` |
| Calidad estática | SonarQube local | Bugs, vulnerabilidades, hotspots, smells, duplicación y cobertura | ver abajo |
| Manual | `docs/audit/*-validation.md` | Revisión visual y casos que aún no tienen prueba de interfaz | — |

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

## Pruebas de interfaz (Playwright)

Requieren Docker con PostgreSQL (`docker compose up -d`) y Google Chrome instalado; no descargan navegadores.

- `tests/e2e/global-setup.ts` borra y migra la base `*_test` y levanta el servidor Anthropic falso en `127.0.0.1:4010`.
- `playwright.config.ts` arranca `next dev` en `localhost:3200` con esa base y credenciales ficticias.
- Cada prueba cambia la respuesta de la IA con `POST /__control` del servidor falso.
- Los fallos dejan captura y traza en `test-results/` (no se versiona); `npx playwright show-trace <archivo>` las abre.

Cubre en prompts: crear proyecto y validación, guardar versiones, recarga, conflicto entre pestañas, copiar y descargar con `[DATO]` (incluido el archivo descargado y el portapapeles real), análisis, error del proveedor, diagnóstico con JSON en bloque de código, ajuste libre con confirmación y respuesta truncada.

Cubre en skills (`tests/e2e/skills.spec.ts`): enlace desde la portada, análisis con estados y preguntas, omitir secciones, vista previa exacta, validación de nombre y descripción, descripciones alternativas, rutas por destino, archivo descargado idéntico a la vista previa, error del proveedor y aviso al salir con cambios sin descargar.

Si `next dev` recarga la página en mitad de una prueba (por ejemplo, al editar `src/` mientras corren), las pruebas fallan por tiempo de espera; vuelve a ejecutarlas sin tocar archivos.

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

- **Interfaz sin cubrir:** el borrador guiado (`SPEC-PROMPT-003`), técnicas y variantes completas, accesibilidad automática (axe) y vista móvil.
- **Proveedor real:** la aceptación de `SPEC-AI-001` y `SPEC-PROMPT-005` necesita una API key local en `.env`.
- **CI:** ejecutar typecheck, pruebas, cobertura y build en cada pull request.
- **Cobertura de interfaz en SonarQube:** los componentes de `src/app` se prueban con Playwright, que no aporta a la cobertura de Vitest; por eso el quality gate de código nuevo puede quedar por debajo del 80 %. Hay que decidir si se excluyen de la cobertura o se mide la de Playwright.
