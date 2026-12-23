import { describe, expect, it } from "vitest";

import { SKILL_SECTION_KEYS } from "@/domain/skill";
import { MIN_SKILL_OPTIONS, SKILL_FALLBACKS, applySkillAnalysis, composeSkillAnswer, emptySkillAnswers, toSkillSections } from "@/domain/skill-answers";
import { parseSkillAnalysis } from "@/domain/skill-analysis";

import { validSkillAnalysisPayload } from "../../support/ai-payloads";

const answer = (change: object) => ({ ...emptySkillAnswers().purpose, ...change });

describe("opciones por sección (NEXO-SKILL-012 a 014)", () => {
  it("sin análisis, cada sección ofrece de 3 a 5 opciones generales distintas", () => {
    const answers = emptySkillAnswers();
    for (const key of SKILL_SECTION_KEYS) {
      expect(answers[key]).toMatchObject({ origin: "missing", state: "pending", question: SKILL_FALLBACKS[key].question });
      expect(answers[key].options.length).toBeGreaterThanOrEqual(MIN_SKILL_OPTIONS);
      expect(answers[key].options.length).toBeLessThanOrEqual(5);
      expect(new Set(answers[key].options).size).toBe(answers[key].options.length);
    }
  });

  it("usa las del análisis y completa con las generales solo hasta tres", () => {
    const payload = validSkillAnalysisPayload();
    payload.sections[2]!.options = ["Leer el diff completo", "no inventar nada"];
    payload.sections[3]!.options = [];
    const answers = applySkillAnalysis(emptySkillAnswers(), new Set(), parseSkillAnalysis(payload));
    expect(answers.instructions.options).toEqual(["Leer el diff completo", "no inventar nada", SKILL_FALLBACKS.instructions.options[0]]);
    expect(answers.outputFormat.options).toEqual(SKILL_FALLBACKS.outputFormat.options);
    expect(answers.activation.options).toHaveLength(3);
    // Lo que la idea ya dice no necesita opciones.
    expect(answers.purpose).toMatchObject({ origin: "provided", text: "Revisar pull requests de TypeScript.", options: [] });
  });

  it("otro análisis no reemplaza lo que la persona ya respondió", () => {
    const before = { ...emptySkillAnswers(), examples: answer({ text: "Mi ejemplo", state: "done" }) };
    const after = applySkillAnalysis(before, new Set(["examples"]), parseSkillAnalysis(validSkillAnalysisPayload()));
    expect(after.examples.text).toBe("Mi ejemplo");
    expect(after.constraints.question).toBe("¿Qué no debe hacer?");
  });
});

describe("texto de cada sección (NEXO-SKILL-013)", () => {
  it("junta opciones y respuesta propia", () => {
    expect(composeSkillAnswer(answer({}))).toBe("");
    expect(composeSkillAnswer(answer({ selected: ["Una"] }))).toBe("Una");
    expect(composeSkillAnswer(answer({ selected: ["Una", "Dos"], text: "Y la mía" }))).toBe("- Una\n- Dos\n\nY la mía");
    // Lo detectado va primero: las opciones lo complementan.
    expect(composeSkillAnswer(answer({ origin: "provided", selected: ["Extra"], text: "Detectado" }))).toBe("Detectado\n\nExtra");
  });

  it("una sección omitida no llega al archivo aunque tenga texto", () => {
    const sections = toSkillSections({ ...emptySkillAnswers(), purpose: answer({ text: "Algo", state: "omitted" }), examples: answer({ text: "Ejemplo" }) });
    expect(sections.purpose.status).toBe("omitted");
    expect(sections.examples).toEqual({ text: "Ejemplo", status: "answered" });
    expect(sections.constraints.status).toBe("missing");
  });
});
