import { redirect } from "next/navigation";

/** Nexo abre directamente en Prompts, como el artefacto (SPEC-UI-001). */
export default function HomePage(): never {
  redirect("/prompts");
}
