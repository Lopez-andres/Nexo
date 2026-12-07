# ADR-004: Primer adaptador de proveedor de IA

**Estado:** aprobada como primera implementación
**Fecha:** 2026-11-14
**Decisor:** Codex, dentro de la dirección técnica aprobada por Andrés

## Contexto

Nexo necesita analizar prompts para identificar sus secciones presentes, faltantes o ambiguas. El producto debe poder cambiar de proveedor sin acoplar el dominio a un SDK concreto y debe funcionar sin pedir al modelo que exponga razonamiento privado.

La sesión de Claude Code o una suscripción Claude Pro no equivale a una credencial de Anthropic API. La aplicación utilizará una API key configurada por separado y nunca intentará reutilizar credenciales de Claude Code.

## Decisión

- El primer adaptador real será Anthropic API mediante Messages API.
- El dominio consumirá un puerto interno de Nexo; no importará el SDK de Anthropic.
- La respuesta de análisis se solicitará en formato estructurado y se validará contra un esquema antes de entrar al dominio.
- El modelo será configurable mediante entorno, sin fijar un modelo concreto en el dominio.
- La credencial se leerá desde configuración segura del servidor en esta primera integración. La conexión por usuario y el almacén de secretos quedan para una especificación posterior.
- Los errores del proveedor se normalizarán, no expondrán la API key y no se registrarán prompts ni respuestas completas.
- El análisis pedirá criterios de verificación observables; no incluirá instrucciones de cadena de pensamiento ni la etiqueta “Piensa paso a paso”.

## Consecuencias

### Positivas

- Nexo obtiene una primera integración real sin perder la abstracción de proveedores.
- El análisis puede evolucionar hacia OpenAI, Google u otros adaptadores.
- La salida estructurada reduce el riesgo de interpretar texto libre como estado del producto.
- La política de verificación es coherente con D-PR-004.

### Costes y riesgos

- Se requiere una API key de Anthropic separada de Claude Pro para ejecutar el flujo real.
- La primera versión no permite todavía que cada usuario conecte su propia cuenta.
- El proveedor puede cambiar modelos, límites y errores; el adaptador debe encapsularlos.

## Referencias técnicas

- [Anthropic Messages API](https://docs.anthropic.com/en/api/messages)
- [Anthropic API errors](https://docs.anthropic.com/en/api/errors)
- [Anthropic prompting guidance](https://docs.anthropic.com/en/docs/build-with-claude/prompt-engineering/prompt-templates-and-variables)
