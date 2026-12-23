# SPEC-PROMPT-007: Límite de palabras en la respuesta

**Estado:** aprobada (pedida por Andrés, 2026-12-23) e implementada. Evidencia: `docs/audit/response-word-limit-validation.md`. Los puntos *(propuesta)* esperan su revisión
**Prioridad:** alta
**Versión:** 1.0
**Última actualización:** 2026-12-23

## Problema

El límite de extensión estaba escondido en la sección Formato, se escribía a mano y necesitaba a la IA para llegar al prompt.

## Decisiones de Andrés (2026-12-23)

- Un control deslizante debajo de «Resumen del paso», de 50 a 1.000 palabras, que se activa y se desactiva.
- El límite queda escrito dentro del prompt: con 200, «Límite de palabras en la respuesta: 200».
- Se refiere a la respuesta de la IA que use el prompt, no al largo del prompt.

## Reglas

- **El texto manda.** El límite es una línea del prompt y el control muestra lo que dice esa línea. No se guarda en otro sitio: se copia, se descarga, se deshace y se recarga con el texto.
- Al activarlo se añade al final, separado por una línea en blanco: `Límite de palabras en la respuesta: 200.` Si el análisis dice que el prompt no está en español, se escribe `Word limit for the response: 200.` *(propuesta)*
- Al moverlo solo cambia el número. Al desactivarlo desaparece la línea y el resto queda idéntico.
- Empieza desactivado. Al activarlo parte de 200, o del último valor usado, y avanza de 50 en 50 *(propuesta)*. Escribir otro número en la línea también vale y el control lo muestra.
- No llama a la IA. Se guarda solo, como cualquier edición.
- Solo hay una línea de límite. `Terminar` conserva la que tenga el prompt. `Ajuste libre` y el cambio de una sección también, salvo que lo pedido hable de la extensión.
- Si el límite está desactivado y la persona ya pidió un máximo de palabras en su texto, `Terminar` lo escribe con esta misma línea y el control aparece activado *(propuesta)*.
- La IA conoce el límite al escribir, para pedir un nivel de detalle que quepa en él.
- El análisis no lee la línea ni pregunta por el número de palabras. Cambiar solo el límite no deja desactualizado el análisis.
- Con el texto vacío o mientras la IA escribe, el control está bloqueado.
- La pantalla avisa de que los modelos cumplen el límite de forma aproximada.

## Fuera de alcance

- Contar o recortar la respuesta real del modelo.
- Límite en Skills.
- Límites en tokens o caracteres.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-PROMPT-701 | un prompt sin límite | se activa el control | aparece al final «Límite de palabras en la respuesta: 200.», se guarda y no se llama a la IA; copiar y descargar lo incluyen |
| NEXO-PROMPT-702 | un límite activo | se mueve el control | solo cambia el número, entre 50 y 1.000, y nunca hay dos líneas |
| NEXO-PROMPT-703 | un límite activo | se desactiva | la línea desaparece y el resto del texto queda idéntico |
| NEXO-PROMPT-704 | un prompt con la línea | se recarga, se deshace o se edita a mano | el control muestra lo que dice el texto |
| NEXO-PROMPT-705 | un límite activo | se usa `Terminar`, `Ajuste libre` o se cambia una sección | la línea sigue una sola vez y con el mismo número, salvo que se pida cambiar la extensión |
| NEXO-PROMPT-706 | un prompt analizado y sin terminar | solo cambia el límite | el análisis no figura como desactualizado, tampoco al recargar |
| NEXO-PROMPT-707 | un prompt con límite | se analiza | la IA no recibe la línea y no pregunta por el número de palabras |
| NEXO-PROMPT-708 | teclado o lector de pantalla | se usa el control | se activa y se mueve con el teclado, y se anuncian nombre, estado y valor |

## Contradicciones con lo aprobado

| Vigente | Cambia a |
|---|---|
| D-PR-003 y NEXO-PROMPT-319 a 322: campo «Extensión de la respuesta» en Formato, de 50 a 5.000 palabras, con la excepción de código, JSON y tablas | Un solo control, de 50 a 1.000 (701 a 703). La excepción desaparece *(propuesta)*: dos controles para lo mismo se contradirían. Quien la necesite puede escribirla en el prompt |

La tabla `prompt_draft_settings` deja de usarse y no se borra. En la base de Andrés está vacía.
