import { validAnalyzerPayload } from "./analysis-fixtures";

/** Análisis válido de una idea de skill (ficticio). */
export function validSkillAnalysisPayload() {
  return {
    sections: [
      { key: "purpose", status: "provided", text: "Revisar pull requests de TypeScript.", question: null, options: [] },
      { key: "activation", status: "inferred", text: "Al pedir la revisión de un PR.", question: "¿Cuándo debe activarse?", options: ["Al abrir un PR", "Al pedir una revisión", "Antes de fusionar"] },
      { key: "instructions", status: "missing", text: null, question: "¿Qué pasos debe seguir?", options: ["Leer el diff completo", "Buscar errores de tipos", "Comprobar las pruebas"] },
      { key: "outputFormat", status: "missing", text: null, question: "¿Cómo debe entregar el resultado?", options: ["Lista por gravedad", "Tabla por archivo", "Resumen breve"] },
      { key: "examples", status: "missing", text: null, question: "¿Qué ejemplo ayudaría?", options: ["Un hallazgo grave", "Un PR sin problemas", "Un caso límite"] },
      { key: "constraints", status: "missing", text: null, question: "¿Qué no debe hacer?", options: ["No cambiar archivos", "No inventar errores", "No aprobar el PR"] },
    ],
    suggestedName: "revisar-pull-requests",
    suggestedDescription: "Revisa pull requests de TypeScript. Úsala cuando se pida revisar un PR.",
  };
}

export const validProposalPayload = () => ({
  content: "## Tarea\n\nResume el artículo en tres viñetas.\n\n## Criterios de calidad\n\n- Tres viñetas exactas.\n",
  changeSummary: "Definí la cantidad y añadí criterios que se pueden comprobar.",
});

/** Skill moldeada válida (ficticia). */
export const validShapedSkillPayload = () => ({
  name: "revisar-pull-requests",
  description: "Revisa pull requests de TypeScript y ordena los hallazgos por gravedad. Úsala al pedir la revisión de un PR.",
  sections: [
    { key: "purpose", text: "Revisa pull requests de TypeScript y señala lo que hay que corregir." },
    { key: "instructions", text: "1. Lee el diff completo.\n2. Busca errores de tipos.\n3. Comprueba que cada hallazgo cite su línea." },
    { key: "outputFormat", text: "Lista por gravedad, con archivo y línea." },
    { key: "constraints", text: "No cambies archivos sin confirmación." },
  ],
  changes: [
    { kind: "reordered", text: "Pasé los activadores a la descripción." },
    { kind: "clarified", text: "Convertí tus opciones en pasos." },
    { kind: "added", text: "Agregué una comprobación: cada hallazgo cita su línea." },
  ],
});

/** Respuesta válida según el esquema que pide cada operación. */
export function payloadForSchema(schema: unknown): unknown {
  const properties = (schema as { properties?: Record<string, unknown> } | undefined)?.properties ?? {};
  if ("suggestedName" in properties) return validSkillAnalysisPayload();
  if ("changes" in properties) return validShapedSkillPayload();
  if ("descriptions" in properties) {
    return { descriptions: ["Revisa PR de TypeScript. Úsala al pedir una revisión.", "Señala errores de tipos en un PR. Úsala antes de fusionar.", "Resume los riesgos de un PR. Úsala al abrirlo."] };
  }
  if ("content" in properties) return validProposalPayload();
  return validAnalyzerPayload();
}
