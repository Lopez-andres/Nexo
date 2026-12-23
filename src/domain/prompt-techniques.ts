/**
 * Técnicas de prompt engineering que la IA aplica según el tipo de tarea
 * (SPEC-PROMPT-006, NEXO-PROMPT-611 y 612). Es la única fuente de estas
 * reglas: la usan el análisis, la reescritura y los ajustes.
 */
export const TASK_TECHNIQUES = [
  { task: "Explicar o enseñar", technique: "fija el nivel de quien aprende y un tema concreto, avanza de lo fácil a lo difícil y termina comprobando que se entendió" },
  { task: "Evaluar o revisar", technique: "escribe criterios explícitos para juzgar; un rol crítico no los reemplaza" },
  { task: "Reescribir un texto", technique: "di qué operación hacer (corregir, resumir, cambiar el tono), para quién y qué se conserva" },
  { task: "Analizar datos", technique: "di qué tipo de análisis se pide (comparar, tendencia, ranking, anomalías) y qué significa «mejor»" },
  { task: "Generar ideas", technique: "pide una cantidad exacta, criterios, restricciones y la misma forma para cada idea" },
  { task: "Formato fijo o clasificación con categorías propias", technique: "usa los ejemplos que dio la persona, separados de las instrucciones y con el mismo formato de la salida" },
  { task: "Cálculo, lógica o diagnóstico", technique: "ordena los pasos y pide verificar el resultado antes de responder" },
  { task: "Planear o decidir entre alternativas", technique: "pide comparar opciones con criterios y elegir una" },
  { task: "Varios entregables", technique: "divide el trabajo en etapas con un resultado intermedio cada una" },
  { task: "Código", technique: "fija lenguaje y versión, entradas y salidas, restricciones y pruebas" },
  { task: "Buscar o usar herramientas", technique: "di qué consultar, que compruebe cada resultado antes de seguir, cuándo parar y cómo citar; solo si el destino tiene herramientas" },
] as const;

const TECHNIQUE_LIST = TASK_TECHNIQUES.map(({ task, technique }) => `- ${task}: ${technique}.`).join("\n");

/** Reglas comunes a cualquier texto que escriba la IA. */
export const WRITING_RULES = `Identifica el tipo de tarea y aplica solo la técnica que le corresponde; si encaja en varias, combina las necesarias:
${TECHNIQUE_LIST}

En todos los casos:
- Una sola lectura posible: alguien que siga el prompt al pie de la letra debe obtener lo que la persona quiere.
- Escribe las instrucciones en positivo. Deja las negativas para límites que se puedan comprobar.
- Conserva el idioma, el objetivo y todos los hechos, enlaces, nombres y restricciones. No inventes datos: lo imprescindible que falte se escribe como [DATO: qué falta].
- El rol fija perspectiva, tono y enfoque. No le inventes credenciales, cargos ni años de experiencia. Si la persona no pidió un rol, no lo añadas.
- Haz que el prompt pida preguntar o decir lo que falta, en lugar de inventarlo.
- La verificación crece con el riesgo: en salud, leyes, dinero o código de producción pide fuentes oficiales y marcar lo incierto.
- Separa de las instrucciones el material pegado. Marca como {variable} lo que cambia en cada uso.
- Incluye solo las restricciones que afectan al resultado: un prompt más largo no es mejor.
- No pidas que el asistente muestre su razonamiento privado.`;

/** Cómo contar lo que cambió. */
export const CHANGE_SUMMARY_RULE = `En "changeSummary" di en una o dos frases, para la persona, qué cambiaste, qué técnica usaste y por qué.`;
