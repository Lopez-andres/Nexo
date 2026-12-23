# SPEC-UI-002: Texto vivo, historial claro y una interfaz que acompaña

**Estado:** aprobada (Andrés, 2026-12-22), implementada y verificada con proveedor simulado; pendiente aceptación visual de Andrés. Evidencia: `docs/audit/guided-skills-and-final-prompt-validation.md`
**Prioridad:** alta
**Versión:** 1.0
**Última actualización:** 2026-12-22

Forma un solo cambio con [SPEC-PROMPT-006](../prompt-creator/SPEC-PROMPT-006.md) (texto único, título y técnicas) y [SPEC-SKILL-002](../skills-creator/SPEC-SKILL-002.md) (opciones y moldeado con IA). Plan: `docs/tasks/UI-003-brief.md`.

## Problema

- Las versiones obligan a pensar en números, confirmar y elegir antes de copiar.
- Las tarjetas del historial muestran el comienzo del prompt («## Rol», «necesito que por favor…»): no se reconoce cuál es cuál.
- Mientras la IA trabaja solo cambia un texto en la barra: la persona no sabe si Nexo sigue ahí.
- Cambiar entre Prompts y Skills es un salto brusco.

## Objetivo

Que la persona trabaje sobre un solo texto, reconozca sus prompts de un vistazo y perciba en todo momento qué está haciendo Nexo.

## Alcance

- Hoja «Tu prompt» editable, con pantalla completa y resumen del paso (imagen 3).
- Franja de pasos numerados y conectados en Prompts y Skills (imagen 2), con los colores de Nexo.
- Historial agrupado por fecha con títulos de pocas palabras (imagen 1).
- Botón `Empezar de nuevo` con forma de píldora e icono (imagen 4).
- Sonidos y pantallas de carga del artefacto.
- Deslizamiento al cambiar de módulo.
- Pruebas Monkey: uso aleatorio y muchas peticiones a la vez.

## Fuera de alcance

- Historial de Skills: las skills siguen sin guardarse (SPEC-SKILL-001).
- Renombrar, buscar o borrar prompts del historial.
- Botón para detener una llamada en curso: hoy la llamada al proveedor no se puede cancelar y ocultarla seguiría gastando uso.
- Ajuste fino de móvil.

## Flujo

1. La entrada muestra el cuadro del prompt y, debajo, el historial por fecha.
2. Al analizar aparece la pantalla de carga y suena el inicio. Al terminar suena el final y se abre el primer paso pendiente.
3. La persona avanza por la franja. La hoja resume lo que va quedando definido.
4. `Terminar` escribe el prompt completo en la hoja. Desde ahí se edita directamente, se copia o se pide un ajuste.
5. `Empezar de nuevo` vuelve a la entrada vacía. El prompt anterior queda en el historial.

## Reglas

### Franja de pasos

- Cada paso es una píldora con un círculo numerado y su nombre; una línea une cada paso con el siguiente.
- Paso activo: círculo relleno, borde y línea con el acento del módulo (verde en Prompts, azul en Skills). El resto, en gris.
- Un paso resuelto cambia su número por ✓ y uno omitido por –; el lector de pantalla anuncia número, nombre y estado *(propuesta)*. La imagen no distingue estos estados y NEXO-UI-006 exige no depender solo del color.
- Prompts tiene siete pasos. Skills tiene siete: las seis secciones y «Nombre y descripción».
- Si no cabe a lo ancho, la franja se desplaza por dentro, no la página.

### Hoja

- Cabecera: icono, «Tu prompt» (o `SKILL.md`), `Copiar`, `Descargar` como botón de icono *(propuesta: la imagen no lo muestra, pero la descarga existe)* y pantalla completa.
- El texto usa letra monoespaciada y números de línea. Una línea larga se parte sin repetir número.
- En Prompts el texto se edita ahí mismo, sin botón `Editar`. En Skills la hoja es de lectura y se edita en cada paso, para que el encabezado del archivo no se pueda romper *(propuesta)*.
- «Resumen del paso» muestra, con ✓, lo último definido (por ejemplo, «Rol establecido: asesor de compras de tecnología») y las demás decisiones. Tras una reescritura muestra qué cambió.
- `Ajuste libre` queda debajo, con cinco atajos que rellenan el campo: más corto, más detallado, otro tono, otro formato y agregar un ejemplo *(propuesta)*.
- La pantalla completa se cierra con `Esc` o con su botón y devuelve el foco al botón que la abrió.

### Historial

- Grupos por día, del más reciente al más antiguo: «Hoy», «Ayer» y después la fecha («21 dic 2026»). Sin hora y sin número de versiones.
- Cada tarjeta muestra solo el título del prompt (SPEC-PROMPT-006).
- Se ven los 10 prompts más recientes, que son los que se conservan (NEXO-PROMPT-614). Una nota lo dice: «Se guardan tus últimos 10 prompts. Al crear otro, se borra el más antiguo».

### Carga

- Toda llamada a la IA muestra, en el lugar donde aparecerá el resultado: animación, frase de lo que se está haciendo y segundos transcurridos.
- Las frases cambian cada 3 s y describen esa operación (analizar, escribir, ajustar o moldear). No afirman pasos que Nexo no puede comprobar ni prometen un tiempo exacto.
- A los 20 s y a los 60 s cambia el mensaje para explicar que sigue trabajando.
- El botón que inició la acción muestra su propio indicador y no se puede pulsar dos veces.
- Si la persona cambia de módulo, la operación continúa: la barra lo dice, suena al terminar y al volver está el resultado o el error.

### Sonidos

| Momento | Sonido |
|---|---|
| Empieza una llamada a la IA | inicio |
| Termina el análisis, la escritura o el moldeado | nivel superado |
| Copiar o aplicar un cambio | moneda |
| Siguiente / Atrás | avance / retroceso |
| Descargar | potenciador |
| Cambiar de módulo | deslizamiento |
| Error / aviso | tono grave / dos tonos |

- Se generan en el navegador, sin archivos ni peticiones. Volumen bajo; un mismo sonido no se repite en menos de 70 ms.
- Activados al inicio, con un botón de silencio en la barra que se recuerda *(propuesta)*. El navegador no permite sonar antes del primer clic o tecla.
- Ningún sonido es la única señal: siempre hay texto.

### Movimiento

- Al ir a Skills el contenido entra desde la derecha; al volver a Prompts, desde la izquierda. El indicador de la barra se desliza hasta el módulo activo. Dura 400 ms como máximo.
- Con «reducir movimiento» activo en el sistema no hay desplazamientos ni giros; quedan los textos y el contador.

### Pruebas Monkey

Una prueba Monkey usa la aplicación al azar, como lo haría alguien que pulsa todo sin orden, para encontrar fallos que nadie pensó en probar. En Nexo son dos:

- **Muchos clics:** un navegador hace acciones al azar en Prompts y Skills: pulsar, pulsar dos veces, escribir y pegar textos raros, teclas, `Esc`, atrás, recargar, cambiar de módulo durante una llamada y cambiar el tamaño.
- **Muchas peticiones:** guardados y creaciones simultáneas contra el servicio y PostgreSQL.

Reglas:

- El azar sale de una semilla: con la misma semilla se repiten las mismas decisiones. Al fallar se muestran la semilla y las últimas acciones.
- Tras cada acción se comprueba que no haya errores en la consola, respuestas 5xx, pantallas de error ni una página bloqueada.
- Usan siempre la base de pruebas y el proveedor simulado. Nunca la base ni la cuenta de Claude de Andrés.
- La suite normal corre unas pocas semillas fijas; `npm run test:monkey` permite recorridos más largos y otra semilla.

## Persistencia y privacidad

- La preferencia de sonido se guarda en `localStorage`, sin contenido del usuario.
- Los sonidos y las animaciones no hacen peticiones de red.

## Criterios de aceptación

| ID | Dado | Cuando | Entonces |
|---|---|---|---|
| NEXO-UI-017 | hay prompts de días distintos | se abre la entrada | aparecen bajo «Hoy», «Ayer» o su fecha, del más reciente al más antiguo, sin hora ni versiones |
| NEXO-UI-018 | un análisis abierto o una skill en curso | se mira la franja | hay siete píldoras numeradas y conectadas; la activa usa el acento del módulo y cada estado se distingue sin color |
| NEXO-UI-019 | la franja | se recorre con teclado o lector de pantalla | cada paso se puede activar y anuncia número, nombre y estado |
| NEXO-UI-020 | la hoja con texto | se observa | muestra números de línea, `Copiar`, `Descargar` y pantalla completa; no aparece ninguna versión |
| NEXO-UI-021 | la hoja | se abre la pantalla completa y se pulsa `Esc` | se ve el mismo texto a pantalla completa y al cerrar el foco vuelve al botón |
| NEXO-UI-022 | se resuelve un paso | se avanza | «Resumen del paso» muestra esa decisión con ✓ y su texto |
| NEXO-UI-023 | cualquier paso | se pulsa `Empezar de nuevo` | se vuelve a la entrada vacía; en Prompts el anterior sigue en el historial y en Skills se pide confirmar porque se pierde |
| NEXO-UI-024 | una llamada a la IA en curso | se espera | se ven la animación, frases que cambian y los segundos; a los 20 y 60 s cambia el mensaje |
| NEXO-UI-025 | una llamada a la IA en curso | se cambia de módulo y se vuelve | la operación no se pierde y se ve su resultado o su error |
| NEXO-UI-026 | sonido activado | ocurre un momento de la tabla | suena su efecto; con el sonido en silencio no suena nada y la preferencia sigue al recargar |
| NEXO-UI-027 | cualquier módulo | se cambia al otro | el contenido se desliza en el sentido correcto en 400 ms o menos |
| NEXO-UI-028 | «reducir movimiento» activo | se usa Nexo | no hay desplazamientos ni giros y la carga sigue informando con texto |
| NEXO-UI-029 | escritorio (≥ 980 px), tema claro y oscuro | se recorre el flujo | la página no se desplaza y los textos y controles nuevos cumplen WCAG AA |
| NEXO-UI-030 | la aplicación de producción con proveedor simulado | se ejecutan cientos de acciones al azar con varias semillas | no hay errores de consola, respuestas 5xx, pantallas de error ni bloqueos |
| NEXO-UI-031 | un recorrido al azar que falla | se repite con su semilla | se conocen la semilla y las últimas acciones para reproducirlo |

## Contradicciones con lo aprobado

| Vigente | Cambia a |
|---|---|
| NEXO-UI-003: cinco recientes con número de versiones | NEXO-UI-017 |
| NEXO-UI-007, 008 y 009: versiones, propuesta por confirmar y elegir versión | SPEC-PROMPT-006 y NEXO-UI-020 |
| SPEC-UI-001 deja fuera los sonidos | Se incluyen |

El resto de SPEC-UI-001 sigue vigente. Al aprobar esta spec, esos criterios se marcan como reemplazados; no se borran.

## Riesgos

- Editor con números de línea y líneas partidas: hay que probar textos largos (20.000 caracteres) y pegado.
- Los sonidos pueden cansar: por eso el volumen bajo y el silencio a un clic.
