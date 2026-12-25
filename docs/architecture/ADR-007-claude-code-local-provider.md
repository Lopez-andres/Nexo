# ADR-007: Proveedor local «Claude Code» para uso personal

**Estado:** aceptada
**Fecha:** 2026-12-22 · **Actualizada:** 2026-12-25
**Decisores:** Andrés (producto y alcance), Claude (arquitectura)

## Contexto

Andrés quiere usar Nexo en su Mac con su suscripción Claude Pro, sin crear una API key de Anthropic. Claude Pro no incluye acceso a la API. Sí incluye Claude Code, que se puede ejecutar en modo no interactivo (`claude -p`) con la sesión ya iniciada en el equipo.

## Decisión

- Se añade un segundo adaptador detrás de los puertos `AiProvider` y `PromptAnalyzer`. Ejecuta el CLI local `claude -p --output-format json --json-schema …` como subproceso.
- Se activa solo con `AI_PROVIDER=claude-code` en el `.env` del servidor. Sin esa variable, Nexo sigue usando la API de Anthropic (ADR-004).
- El subproceso se ejecuta con estas condiciones:
  - sin herramientas (`--tools ""`), en modo seguro (sin CLAUDE.md, skills, plugins, hooks ni MCP) y sin guardar la sesión;
  - en una carpeta temporal vacía;
  - sin `ANTHROPIC_API_KEY`, `ANTHROPIC_AUTH_TOKEN` ni `ANTHROPIC_BASE_URL` en su entorno, para que use la sesión de la suscripción y no facture a la API.
- El prompt entra por la entrada estándar, nunca como argumento de línea de comandos.
- Los registros guardan solo el tipo de fallo y el código de salida. Nunca guardan el prompt, la respuesta ni la salida de error del CLI (NEXO-AI-010).
- El análisis se guarda con `providerType = "anthropic"` y el modelo que informa el CLI. El modelo sigue siendo de Anthropic; solo cambia la vía de acceso.

## Límites (obligatorios)

- **Uso personal y local.** Cada persona usa su propio Claude Code, en su propio equipo y con su propia cuenta. Una instalación de Nexo nunca atiende a otras personas con la suscripción de quien la instaló.
- **Sin credenciales.** Nexo no ofrece iniciar sesión en Claude ni lee, guarda o reenvía sus credenciales: la sesión la gestiona Claude Code, sin modificar.
- Un despliegue para otros usuarios exige API key (ADR-004) o la decisión pendiente de ADR-006.
- Los comandos `npm run dev` y `npm start` escuchan solo en `localhost`: otros equipos de la red no pueden abrir Nexo ni gastar la suscripción.
- Consume los límites de uso del plan, igual que usar Claude Code a mano.

## Consecuencias

- Cada llamada tarda unos segundos más, porque arranca el CLI.
- Depende de que `claude` esté instalado y con sesión iniciada. Si falta, Nexo muestra un error de configuración accionable.
- Las pruebas usan un ejecutable simulado. No llaman al CLI real.

## Actualización 2026-12-25

Andrés pidió que otras personas puedan usar Nexo en su equipo igual que él. El límite anterior nombraba solo su suscripción; ahora se aplica a cada persona con la suya. El código no cambia.

**Por verificar:** las [condiciones de Claude Code](https://code.claude.com/docs/en/legal-and-compliance) (consultadas el 2026-12-25) no resuelven este caso. Permiten que cada usuario entre con su suscripción en el Claude Code sin modificar, pero piden API key a quien desarrolla productos y prohíben enviar solicitudes con planes Free, Pro o Max en nombre de sus usuarios. Hasta tener respuesta de Anthropic, el README lo avisa y la API key es la vía sin dudas.
