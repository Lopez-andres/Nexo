import { SKILL_SECTION_KEYS, type SkillSection, type SkillSectionKey } from "./skill";
import type { SkillAnalysis, SkillAnalysisStatus } from "./skill-analysis";

/** Respuestas de la persona en cada paso del creador de skills (SPEC-SKILL-002). */
export interface SkillAnswer {
  /** De dónde salió el texto inicial: la idea, una deducción de la IA o nada. */
  readonly origin: SkillAnalysisStatus;
  readonly question: string;
  readonly options: readonly string[];
  readonly selected: readonly string[];
  readonly text: string;
  readonly state: "pending" | "done" | "omitted";
}

export type SkillAnswers = Readonly<Record<SkillSectionKey, SkillAnswer>>;

export const MIN_SKILL_OPTIONS = 3;

interface Fallback { readonly question: string; readonly options: readonly string[] }

/** Pregunta y opciones generales, para cuando el análisis no trae las suyas (NEXO-SKILL-014). */
export const SKILL_FALLBACKS: Readonly<Record<SkillSectionKey, Fallback>> = {
  purpose: {
    question: "¿Qué problema concreto resuelve?",
    options: [
      "Automatizar una tarea repetitiva del proyecto",
      "Aplicar las convenciones y el estilo de mi equipo",
      "Revisar trabajo y señalar problemas con su solución",
      "Generar un tipo de archivo o documento concreto",
    ],
  },
  activation: {
    question: "¿Cuándo debe activarse y cuándo no?",
    options: [
      "Cuando se usen ciertas palabras clave",
      "Al trabajar con cierto tipo de archivo",
      "Al empezar una tarea específica",
      "Cuando se mencione el tema, aunque no se nombre la skill",
    ],
  },
  instructions: {
    question: "¿Qué recibe, qué pasos sigue y cómo comprueba que quedó bien?",
    options: [
      "Analizar primero, generar después y revisar al final",
      "Seguir una lista de verificación paso a paso",
      "Preguntar los datos que falten antes de empezar",
      "Validar el resultado y corregirlo antes de entregar",
    ],
  },
  outputFormat: {
    question: "¿Qué entrega y con qué forma?",
    options: [
      "Una plantilla Markdown con encabezados fijos",
      "Código listo para pegar",
      "Una lista de verificación con el estado de cada punto",
      "Un informe breve con los hallazgos más importantes primero",
    ],
  },
  examples: {
    question: "¿Qué ejemplo de entrada y salida ayudaría?",
    options: [
      "Un caso típico con su entrada y su salida",
      "Un caso límite y cómo resolverlo",
      "Un resultado incorrecto y su versión corregida",
    ],
  },
  constraints: {
    question: "¿Qué no debe hacer y cuándo debe parar o preguntar?",
    options: [
      "No inventar datos: pedir los que falten",
      "Respetar las convenciones que ya existen",
      "No modificar archivos sin confirmación",
      "Mantener el resultado breve",
    ],
  },
};

const sameOption = (a: string, b: string) => a.localeCompare(b, "es", { sensitivity: "base" }) === 0;

/** Completa hasta tres con las generales, sin repetir. */
function completeOptions(key: SkillSectionKey, options: readonly string[]): string[] {
  const missing = SKILL_FALLBACKS[key].options.filter((fallback) => !options.some((option) => sameOption(option, fallback)));
  return options.length === 0 ? missing : [...options, ...missing.slice(0, Math.max(0, MIN_SKILL_OPTIONS - options.length))];
}

function toRecord(answer: (key: SkillSectionKey) => SkillAnswer): SkillAnswers {
  return Object.fromEntries(SKILL_SECTION_KEYS.map((key) => [key, answer(key)])) as Record<SkillSectionKey, SkillAnswer>;
}

/** Sin análisis: todas las secciones por definir, con opciones generales. */
export function emptySkillAnswers(): SkillAnswers {
  return toRecord((key) => ({ origin: "missing", question: SKILL_FALLBACKS[key].question, options: completeOptions(key, []), selected: [], text: "", state: "pending" }));
}

/** Une un análisis con lo respondido: lo que la persona ya tocó no se reemplaza. */
export function applySkillAnalysis(current: SkillAnswers, touched: ReadonlySet<SkillSectionKey>, analysis: SkillAnalysis): SkillAnswers {
  return toRecord((key) => {
    if (touched.has(key)) return current[key];
    const { status, text, question, options } = analysis.sections[key];
    return {
      origin: status,
      question: question ?? SKILL_FALLBACKS[key].question,
      // Lo que la idea ya dice no necesita opciones; las que lleguen solo lo complementan.
      options: status === "provided" ? options : completeOptions(key, options),
      selected: [],
      text: text ?? "",
      state: "pending",
    };
  });
}

/** Texto de la sección con todo lo elegido y escrito; vacío si no hay nada. */
export function composeSkillAnswer({ origin, selected, text }: SkillAnswer): string {
  const options = selected.length > 1 ? selected.map((option) => `- ${option}`).join("\n") : selected[0] ?? "";
  // Lo detectado va primero y las opciones lo complementan; en una sección vacía es al revés.
  const parts = origin === "missing" ? [options, text] : [text, options];
  return parts.filter((part) => part.trim()).join("\n\n");
}

export function toSkillSections(answers: SkillAnswers): Record<SkillSectionKey, SkillSection> {
  return Object.fromEntries(SKILL_SECTION_KEYS.map((key) => {
    const text = composeSkillAnswer(answers[key]);
    return [key, { text, status: answers[key].state === "omitted" ? "omitted" : text ? "answered" : "missing" }];
  })) as Record<SkillSectionKey, SkillSection>;
}
