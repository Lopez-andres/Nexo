# UI-001, ronda 2: volver a la estructura del artefacto

**Motivo (Andrés):** el diseño de la ronda 1 se ve colapsado y no se parece al artefacto original, cuya estructura funcionaba y solo necesitaba pulir detalles. Esta ronda **sustituye** el enfoque de layout de `UI-001-figma-brief.md`; lo demás de ese brief sigue vigente.

## Fuente de la estructura

`docs/design/artefacto/nexo.html`: ábrelo en el navegador y recórrelo (escritorio 1440 y móvil 390, "Cargar ejemplo" incluido; las funciones de IA no responden fuera de Claude, para esos estados lee el CSS y el JavaScript). **Si el archivo no está, detente y pídelo.**

Regla: **replicar primero, pulir después.** No reinventes la disposición. Ante una duda entre el artefacto y tu criterio, gana el artefacto; ante una contradicción con una spec, gana la spec y la reportas.

## Estructura que se conserva

1. **Barra superior fija:** marca a la izquierda; al centro, control segmentado `Prompts · Skills · Informes`; a la derecha, estado ("Listo"), sonido y tema.
2. **Entrada:** columna centrada (720 px máx.): título grande, una frase, y **una sola tarjeta** con el campo de prompt base, `Analizar prompt` y `Cargar ejemplo`. Debajo, historial.
3. **Trabajo:** tira de píldoras de secciones arriba; debajo **dos columnas** (1 : 1,15). Izquierda: pestañas `Secciones · Técnicas · Diagnóstico · Variantes` y una tarjeta con **una pregunta a la vez**, barra de progreso y navegación abajo. Derecha: hoja `Prompt resultante` en monoespaciada, selector de versión, `Copiar`, desplegables y `Ajuste libre`.
4. Contenedor máximo de 1180 px. En móvil, una columna.

La ronda 1 mostraba las siete decisiones en lista junto a formularios. Vuelve al paso a paso del artefacto: las píldoras son el índice y el estado de cada sección.

## Pulido (los únicos cambios permitidos)

- Siete píldoras en vez de seis (D-PR-007). Texto del encabezado acorde.
- Sin Balance.
- Integra lo ya aprobado en specs dentro de esta estructura: confirmar/editar/omitir por sección, extensión en palabras y vista previa antes de guardar versión (PROMPT-003).
- Técnicas, diagnóstico, variantes y ajuste libre no tienen spec: márcalos `Propuesta`.

## Color

- Usa la paleta que Andrés te dio, con la regla del artefacto: **interfaz en neutros; el color solo como señal** (selección, estado, foco). Botón principal oscuro, fondo casi blanco, tarjetas blancas con borde fino. No tiñas fondos ni tarjetas completas.
- Cada módulo tiene su acento (en el artefacto: verde Prompts, azul Skills, rojo Informes).
- Si la paleta no permite cumplir AA con esta regla, muestra la alternativa y pregunta.

## Para que no se vea colapsado

- Frames a tamaño real (1440 y 390), un frame por pantalla, separados al menos 160 px, en filas por flujo.
- Texto base mínimo 16 px; auxiliar mínimo 14 px. Espaciado en múltiplos de 4; relleno de tarjeta 20 px.
- Los estados (carga, error, vacío) van en una fila aparte debajo del flujo, solo del componente que cambia.

## Entrega y punto de parada

No borres la ronda 1: muévela a `Archivo`. Entrega **solo cuatro frames**: Entrada y Trabajo, cada uno en 1440 y 390. **Detente y espera la aprobación de Andrés** antes de dibujar estados, otros módulos o el resto del design system.
