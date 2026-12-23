import { redirect } from "next/navigation";

/** La creación vive ahora en la entrada de Prompts (SPEC-UI-001). */
export default function NewPromptProjectPage(): never {
  redirect("/prompts");
}
