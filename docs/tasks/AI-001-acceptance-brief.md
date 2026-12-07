# Brief para Codex: aceptación real de SPEC-AI-001

**Estado:** aprobado para construcción
**Especificación:** [SPEC-AI-001](../../specs/ai/SPEC-AI-001.md) (sin cambios de alcance)
**Rol:** Codex construye y verifica. Claude revisa el reporte. Andrés acepta.

## Lectura obligatoria

1. `AGENTS.md`
2. `specs/ai/SPEC-AI-001.md`
3. `docs/architecture/ADR-004-ai-provider.md`
4. `docs/audit/ai-analysis-validation.md` (estado actual y pendientes)

## Objetivo

Cerrar los pendientes de aceptación de `SPEC-AI-001`: demostrar con una llamada real a Anthropic que el flujo cumple los criterios `NEXO-AI-001` a `NEXO-AI-010`. No se añaden funcionalidades.

## Alcance

- Preparar la rama y el commit base (tarea T0).
- Comprobar la configuración local sin exponer secretos (T1).
- Ejecutar un análisis real y verificar el contrato (T2).
- Verificar privacidad en logs (T3).
- Revisar la interfaz con el análisis persistido (T4).
- Resolver la comprobación `x-api-key` (T5).
- Actualizar la evidencia (T6).

## Fuera de alcance

- Cambios en el contrato `PromptAnalysis`, en el esquema Prisma o en el flujo de la UI.
- Reescritura, técnicas, `ProviderConnection` persistente, autenticación, nuevos módulos.
- Elegir un modelo por defecto en el código. Es una decisión pendiente de Andrés.
- Dependencias nuevas. Si crees que hace falta una, detente y repórtalo.

Si una verificación revela un defecto en el código, corrígelo solo si es mínimo y localizado, y regístralo en el reporte. Si implica un cambio de contrato o de alcance, detente y repórtalo.

## Tareas

### T0. Rama y commit base

1. Trabaja en la rama `codex/ai-001-acceptance`.
2. Antes de cualquier cambio, crea en `main` un commit base con el estado actual del repositorio.
3. Excluye del commit `.env` (ya ignorado) y `reports/angular-desde-cero-guia.zip`. Este archivo no parece pertenecer a Nexo: no lo borres, solo no lo incluyas, y menciónalo en el reporte.
4. Ejecuta `git status` y confirma que no hay secretos en lo que se commitea.

### T1. Configuración local

1. Confirma que `.env` existe y que `ANTHROPIC_API_KEY` y `ANTHROPIC_MODEL` tienen valor. Andrés los configura; no los pidas por chat ni los escribas en archivos versionados.
2. No imprimas, copies ni registres el valor de la key en ningún comando ni reporte. Solo indica "definida" o "ausente".
3. Si falta algo, detente y pide a Andrés que lo configure.

### T2. Análisis real (NEXO-AI-002, 003, 004, 005, 009)

1. Levanta la base y las migraciones según el README (`docker compose up -d --wait db`, `npm run db:deploy`).
2. Inicia `npm run dev`.
3. Crea un proyecto con un prompt **no sensible y deliberadamente incompleto** (por ejemplo, una sola frase sin audiencia, tono ni formato).
4. Pulsa `Analizar prompt` y registra:
   - que se persiste un análisis asociado al proyecto y a la versión exacta;
   - que aparecen exactamente siete secciones, en el orden `role, task, audience, context, tone, format, examples`;
   - que las secciones sin información son `missing` o `unclear`, con pregunta y opciones, y que ninguna contiene datos inventados;
   - que al recargar la ruta del proyecto el último análisis sigue visible.
5. Repite con un prompt más completo y confirma que las secciones presentes se marcan `complete` con `text` fiel al original.

### T3. Privacidad (NEXO-AI-007, 010)

1. Revisa la salida del servidor durante T2. Confirma que no aparecen la API key, el prompt completo ni la respuesta completa del modelo.
2. Provoca un fallo de configuración (quita temporalmente `ANTHROPIC_MODEL` o usa una key inválida) y confirma:
   - mensaje de error accionable y sin valores secretos;
   - el prompt sigue disponible y no se persiste un análisis;
   - restaura la configuración después.

### T4. Revisión visual (NEXO-AI-003, 004, 009)

Con el navegador, comprueba en el workspace con el análisis persistido:

- la interfaz indica que el análisis usa un proveedor externo;
- las siete secciones, sus estados, preguntas y opciones se leen con claridad;
- los estados de carga y de error se ven correctamente.

Adjunta una descripción de lo observado. Una captura es opcional; si la guardas, no debe mostrar secretos.

### T5. Comprobación `x-api-key`

La validación previa reporta una comprobación externa que esperaba `x-api-key`, mientras que el SDK instalado usa `Authorization: Bearer`.

1. Localiza dónde existe esa comprobación (en el repositorio o en un script externo). `grep` sobre `src/`, `tests/` y `docs/` no la encontró con ese literal.
2. Si está en el repositorio, corrígela para validar el comportamiento real del SDK. Si no está, déjalo documentado.
3. No cambies la forma en que el adaptador se autentica.

### T6. Evidencia

Actualiza `docs/audit/ai-analysis-validation.md` con:

- fecha y resultados exactos de cada comprobación;
- una tabla `NEXO-AI-001` a `NEXO-AI-010` con estado (`Comprobado`, `Por verificar` o `Falla`) y la evidencia de cada una;
- los pendientes que sigan abiertos.

No marques `SPEC-AI-001` como `implementada` en `specs/`. Esa decisión la toma Claude tras revisar el reporte y Andrés la acepta.

## Verificaciones obligatorias

Ejecuta y reporta el resultado exacto de:

```bash
npm run typecheck
npm test
npm run test:integration
npm run build
git diff --check
```

## Criterio de terminado

- Los criterios `NEXO-AI-001` a `NEXO-AI-010` tienen estado y evidencia en el reporte.
- Ningún secreto, prompt completo ni respuesta completa aparece en commits, logs ni reportes.
- El diff es pequeño y solo toca lo necesario.
- Las verificaciones obligatorias pasan, o los fallos están reportados con su causa.

## Reporte final

Entrega en tu respuesta, de forma breve:

1. Qué cambió (archivos y motivo).
2. Resultado exacto de cada verificación.
3. Trazabilidad: criterio → evidencia.
4. Qué quedó pendiente o fallando.
5. Decisiones o desviaciones que requieren a Claude o a Andrés.
