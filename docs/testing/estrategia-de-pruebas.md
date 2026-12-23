# Estrategia de pruebas de Nexo

**Actualizado:** 2026-12-23

## Capas

| Capa | Dónde | Qué comprueba | Comando |
|---|---|---|---|
| Unitarias | `tests/unit/` | Dominio, casos de uso, handlers, adaptadores con clientes simulados y reglas de arquitectura | `npm test` |
| Integración | `tests/integration/` | PostgreSQL real (Docker), migraciones y el SDK de Anthropic contra un servidor HTTP falso | `npm run test:integration` |
| Interfaz (E2E) | `tests/e2e/` | Recorridos reales en Chrome contra la versión compilada, PostgreSQL de pruebas y el servidor Anthropic falso | `npm run test:e2e` |
| Monkey | `tests/e2e/monkey.*` | Uso al azar con semilla: la aplicación no se rompe haga lo que haga la persona | `npm run test:monkey` |
| Cobertura | `coverage/` (no se versiona) | Todas las pruebas con informe lcov y HTML | `npm run test:coverage` |
| Calidad estática | SonarQube local | Bugs, vulnerabilidades, hotspots, smells, duplicación y cobertura | ver abajo |
| Manual | `docs/audit/*-validation.md` | Revisión visual y casos que aún no tienen prueba de interfaz | — |

Cada prueba lleva en su nombre el criterio de aceptación que cubre (`NEXO-…`). El mapa completo está en `docs/audit/repo-audit-2026-12.md`.

## Mínimos de cobertura

`vitest.config.ts` falla si no se cumplen:

- Global: 60 % de líneas.
- `src/domain/**`: 90 % de líneas y 85 % de ramas.
- `src/application/**`: 90 % de líneas y 75 % de ramas.

Los componentes de pantalla (`src/app/**/*.tsx`) no cuentan: se prueban con Playwright, que no aporta a esta cobertura (decisión de Andrés, 2026-12-22). Los mínimos no se bajan sin decisión explícita.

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
- `playwright.config.ts` compila y arranca la aplicación (`next build` + `next start`) en `localhost:3200` con esa base y credenciales ficticias. Fija `AI_PROVIDER=anthropic` para no usar nunca el Claude Code local.
- Cada prueba cambia la respuesta de la IA con `POST /__control` del servidor falso.
- Los fallos dejan captura y traza en `test-results/` (no se versiona); `npx playwright show-trace <archivo>` las abre.

Cubre en prompts (`tests/e2e/prompts.spec.ts`): entrada y barra, historial por fecha y límite de 10, recolección, escritura al terminar y su fallo, guardado automático, `Deshacer`, ajuste libre, conflicto entre pestañas, copiar y descargar con `[DATO]` (incluido el archivo y el portapapeles real), sonidos, carga, deslizamiento y memoria entre módulos. Diagnóstico, técnicas y variantes ya no están en pantalla; sus reglas se prueban en unitarias e integración.

Cubre en skills (`tests/e2e/skills.spec.ts`): enlace desde la barra, opciones por sección, moldeado por herramienta y su fallo, `Deshacer`, prácticas con enlace, rutas, validación de nombre y descripción, descripciones alternativas, archivo descargado idéntico a la hoja y aviso al salir con cambios sin descargar.

Cubre el inicio de sesión (`tests/e2e/login.spec.ts`) con un segundo servidor en `localhost:3201`: entrada, salida, cuentas separadas, sesión terminada y las pantallas a 390, 768, 1280 y 1440 px en los dos temas. Google no se visita; su respuesta se simula en `tests/integration/google-auth.test.ts`.

Cubre contraste y foco (`tests/e2e/contrast.spec.ts`): texto visible con contraste AA en los dos temas.

## Pruebas Monkey

`tests/e2e/monkey.ts` usa la aplicación al azar: pulsa, pulsa dos veces, escribe y pega textos raros, usa teclas, va atrás, recarga, cambia de módulo y de tamaño, y hace que la IA simulada falle o tarde. Tras cada acción comprueba que:

- no hay errores en la consola, excepciones, respuestas 5xx ni diálogos del navegador;
- no hay pantallas de error, en blanco ni bloqueadas, y el estudio no se desplaza;
- lo que decía «Guardado» sigue igual al recargar y el historial no pasa de 10;
- nada sale de `localhost`.

Todo el azar sale de una semilla. Con la misma se repiten las decisiones, aunque los tiempos del navegador pueden variar el recorrido. Al fallar muestra la semilla, las últimas acciones y el comando para repetirlo:

```bash
MONKEY_SEED=42 MONKEY_ACTIONS=1000 npm run test:monkey
```

`npm run test:e2e` corre cuatro semillas fijas. «Muchas peticiones a la vez» se prueba en integración (`NEXO-PROMPT-615`).

## Caché de desarrollo

Si `npm run dev` empieza a recargar la página sin parar, detén el servidor y borra la caché de desarrollo:

```bash
rm -rf .next/dev
```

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

## Integración continua

`.github/workflows/ci.yml` ejecuta en cada pull request los tipos, las pruebas con cobertura, la compilación, Playwright y la revisión de dependencias. `codeql.yml` añade el análisis de seguridad. Ninguno usa secretos.

## Pendiente

- **Interfaz sin cubrir:** el borrador guiado (`SPEC-PROMPT-003`), técnicas y variantes completas, y accesibilidad automática (axe).
- **Proveedor real:** la aceptación de `SPEC-AI-001` y `SPEC-PROMPT-005` necesita una API key local en `.env`.
- **Cobertura de interfaz en SonarQube:** los componentes de `src/app` se prueban con Playwright, que no aporta a la cobertura de Vitest; por eso el quality gate de código nuevo puede quedar por debajo del 80 %. Vitest ya los excluye; falta decidir si SonarQube también.
