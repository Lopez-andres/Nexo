# Validación de SPEC-UI-002, SPEC-PROMPT-006 y SPEC-SKILL-002

**Fecha:** 2026-12-22
**Rama:** `feat/guided-skills-and-final-prompt`
**Plan:** `docs/tasks/UI-003-brief.md`
**Construido por:** Claude

## Trazabilidad

| Criterio | Evidencia |
|---|---|
| NEXO-PROMPT-601 y 604 guardado automático y fallos | `prompt-session.test.ts`, `prompt-handlers.test.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-602 al volver aparece el último texto | `prompt-project-repository.contract.ts`, `prompts.spec.ts` (también si un guardado llega mientras se recarga) |
| NEXO-PROMPT-603 `Deshacer` | `prompt-session.test.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-605 dos pestañas | `prompt-project-repository.contract.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-606 versiones anteriores ocultas, no borradas | `migrations.test.ts`; copia de la base local (ver abajo) |
| NEXO-PROMPT-607 cambiar una sección conserva lo editado | `prompt-improvement-service.test.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-608 y 609 título | `prompt-title.test.ts`, `prompt-analysis-service.test.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-610 a 612 opciones y técnicas | `prompt-analysis-instructions.test.ts`, `prompt-analysis.test.ts`, `prompt-improvement-service.test.ts`. Comprueban lo que se pide a la IA, no la calidad de su respuesta |
| NEXO-PROMPT-613 copiar y descargar lo visible | `prompt-export.test.ts`, `prompts.spec.ts` |
| NEXO-PROMPT-614 últimos 10 | `prompt-project-repository.contract.ts` (memoria y PostgreSQL), `prompts.spec.ts` |
| NEXO-PROMPT-615 muchas peticiones | `prisma-prompt-project-repository.test.ts`, `prompt-project-repository.contract.ts` |
| NEXO-SKILL-012 a 014 opciones por sección | `skill-answers.test.ts`, `skill-session.test.ts`, `skills.spec.ts` |
| NEXO-SKILL-015 a 017 moldeado, omitidas y `Deshacer` | `skill-analysis.test.ts`, `skill-creator-service.test.ts`, `skill-session.test.ts`, `skills.spec.ts` |
| NEXO-SKILL-018 y 021 prácticas y rutas por herramienta | `skill.test.ts`, `skills.spec.ts` |
| NEXO-SKILL-019 fallo del moldeado | `skill-session.test.ts`, `skills.spec.ts` |
| NEXO-SKILL-020 aviso de `[DATO: …]` | `skills.spec.ts` |
| NEXO-UI-017 historial por fecha | `prompt-screens.test.ts`, `prompts.spec.ts` |
| NEXO-UI-018, 019 y 022 franja y resumen | `prompts.spec.ts`, `skills.spec.ts` |
| NEXO-UI-020 y 021 hoja y pantalla completa | `prompts.spec.ts` |
| NEXO-UI-023 `Empezar de nuevo` | `prompts.spec.ts`, `skills.spec.ts` |
| NEXO-UI-024 a 026 carga, cambio de módulo y sonidos | `feedback.test.ts`, `prompts.spec.ts`, `skills.spec.ts` |
| NEXO-UI-027 y 028 deslizamiento y movimiento reducido | `prompts.spec.ts` con las dos preferencias |
| NEXO-UI-029 sin desplazar la página y contraste AA | `contrast.spec.ts`, `skills.spec.ts`, comprobación continua del Monkey |
| NEXO-UI-030 y 031 Monkey | `monkey.spec.ts` |

## Verificaciones

- `npx tsc --noEmit`: aprobado.
- `npm run test:coverage`: 46 archivos y 690 pruebas (625 unitarias y 65 de integración); 91,45 % de líneas.
- `npm run test:e2e`: 54 pruebas contra la versión compilada, incluidas cuatro semillas Monkey de 200 acciones. La compilación forma parte del arranque.
- Monkey largo: 16 recorridos de 700 acciones (semillas 101 a 110, 108 repetida y 201 a 205). Falló la 108; corregida, pasa.
- Aplicación de desarrollo con la base local migrada: entrada, historial y un prompt anterior abren sin errores en consola ni en el servidor.

## Qué encontró el Monkey

| Fallo | Corrección |
|---|---|
| Cada carga pedía un icono que no existía y dejaba un 404 en la consola | `src/app/icon.svg` |
| Si se recargaba justo después de escribir, el guardado podía llegar después de que el servidor leyera el texto anterior. La pantalla mostraba el texto viejo como «Guardado» y, al seguir editando, avisaba de un conflicto con «otra pestaña» | Tras recargar, la hoja vuelve a pedir lo guardado. Prueba de regresión en `prompts.spec.ts`; falla sin la corrección |
| Un nombre de skill de miles de caracteres se mostraba entero como título y empujaba el estudio fuera de la ventana | El título se corta a dos líneas. Prueba de regresión en `skills.spec.ts` |

También se corrigieron fallos de la propia prueba: salir a una página en blanco con «atrás» y comparar el texto antes de que terminara ese guardado tardío.

## Revisión del PR (2026-12-23)

Cada fallo se reprodujo con una prueba antes de corregirlo.

| Fallo | Corrección |
|---|---|
| Lo escrito mientras la IA trabajaba no se guardaba hasta que terminaba: el navegador ejecuta las acciones de servidor una tras otra | Las llamadas a la IA van por la ruta `/api/ai`, que solo acepta peticiones de la propia página (`ai-request.test.ts`, `prompts.spec.ts`) |
| `Deshacer` descartaba lo corregido después del cambio de la IA | Lo reemplazado se conserva: `Deshacer` otra vez lo recupera (`prompt-session.test.ts`, `prompts.spec.ts`) |
| Una skill recién creada con secciones vacías salía como desactualizada | Vacía y omitida cuentan igual (`skill-session.test.ts`) |
| Si la IA escribía los encabezados en otro idioma, el prompt quedaba vacío | Se compara la sección, no su nombre (`prompt-draft.test.ts`) |
| En un prompt en inglés, el límite se reponía en español | Se repone en el idioma que tenía (`prompt-improvement-service.test.ts`) |
| «Palabras clave» o «límite de edad» en un ajuste apagaban la protección del límite | Solo cuentan los pedidos sobre la extensión (`response-word-limit.test.ts`) |

Resultado: 733 pruebas unitarias y de integración, y 58 de navegador, aprobadas.

## Base local de Andrés

- Copia de seguridad fuera del repositorio, restaurada en una base temporal y comparada antes de migrar.
- Migración aplicada: 13 prompts, 24 versiones, 8 análisis y 43 decisiones, sin perder ninguna fila.
- Una llamada a la IA puso título a los 13. Al hacerlo se descubrió que `scripts/run.mjs` cerraba el cargador antes de tiempo; corregido.
- El historial muestra 10. Los que sobran se borran solo al crear el próximo prompt.

## Muestra con IA real (2026-12-23)

Con Claude Code local y una base de datos aparte, ya borrada; los prompts de Andrés no se tocaron. Fueron 31 llamadas: 22 de la muestra y 9 para repetir lo corregido y medir respuestas. Revisada a mano por Claude.

| Caso | Técnica aplicada | Resultado |
|---|---|---|
| Explicar hilos en Java | Nivel, orden de fácil a difícil y preguntas finales | Cumple |
| Evaluar una propuesta | Un criterio por punto y supuestos marcados | Cumple; trata «la alcaldía seguro la usará» como algo sin comprobar |
| Ideas de videos (en inglés) | Cantidad exacta, criterios y misma forma | Cumple; escrito en inglés |
| Clasificar mensajes | Categorías definidas y ejemplos de la persona | Cumple; añade «revisar» para lo que no encaja y lo cuenta |
| Elegir un portátil | Comparar con criterios y elegir uno | Cumple; deja `[DATO: país]` y pide verificar precios |
| Función en TypeScript | Entrada, salida, límites y casos comprobables | Cumple |

- NEXO-PROMPT-611: los seis «Qué cambió» dicen qué técnica se usó.
- NEXO-PROMPT-612: ningún rol, credencial ni dato inventado; en los seis se omitió el rol y no apareció.
- Skills para Claude Code, Codex, Gemini y Cursor: cuatro `SKILL.md` válidos, sin las secciones omitidas y con la lista de ajustes. La misma idea para Claude Code y Codex dio dos archivos correctos y parecidos, sin nada propio de otra herramienta.
- Duración por llamada: de 5 a 13 segundos.

| Encontrado | Corrección |
|---|---|
| Pedir «Sube el límite a 500 palabras» en `Ajuste libre` no hacía nada: la IA daba prioridad al límite vigente | El límite vigente no se envía cuando se pide cambiarlo. Repetido con la IA real: solo cambia el número |
| Un título quedó cortado: «Función TypeScript para validar correos es» | La instrucción pide una frase completa. Repetido: «Función TypeScript para validar correos» |
| Algunas opciones de «Ejemplos» eran promesas («Pegaré un ejercicio…») y no respondían nada | Ahora cada opción es un ejemplo ya escrito o «Sin ejemplos». Repetido en dos prompts |

La muestra es pequeña: comprueba que el flujo real funciona, no garantiza cada resultado.

## Pendiente

- Aceptación visual de Andrés.
- `SPEC-EVAL-001` compara versiones que ya no existen: hay que replantearla.
- Móvil: el Monkey prueba tamaños pequeños, pero nadie ha revisado el diseño.
- SonarQube no se ha vuelto a ejecutar.
