/** Resultado de análisis válido y ficticio para pruebas (no procede de ningún proveedor). */
export function validAnalysisPayload() {
  return {
    language: "es",
    sections: [
      { key: "role", status: "missing", text: null, question: "¿Qué rol debe asumir el asistente?", options: ["Editor", "Analista"] },
      { key: "task", status: "complete", text: "Resumir el artículo en tres viñetas.", question: null, options: [] },
      { key: "audience", status: "unclear", text: "lectores", question: "¿Quién leerá el resumen?", options: ["Directivos", "Estudiantes", "Público general"] },
      { key: "context", status: "missing", text: null, question: "¿De dónde procede el artículo?", options: [] },
      { key: "tone", status: "complete", text: "Tono neutral.", question: null, options: [] },
      { key: "format", status: "complete", text: "Tres viñetas.", question: null, options: [] },
      { key: "examples", status: "missing", text: null, question: "¿Quieres incluir un ejemplo de resumen?", options: ["Sí", "No"] },
    ],
  };
}

/** Lo que devuelve el proveedor: el análisis con el título del prompt (SPEC-PROMPT-006). */
export function validAnalyzerPayload(title: unknown = "Resumen de un artículo") {
  return { title, ...validAnalysisPayload() };
}

export type AnalysisPayload = ReturnType<typeof validAnalysisPayload>;
