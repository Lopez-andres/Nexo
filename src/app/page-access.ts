import { redirect } from "next/navigation";

import { ConfigurationError } from "@/config/env";
import { UnauthenticatedError } from "@/domain/errors";
import { requireAccess } from "@/infrastructure/composition";

/** Primera línea de toda página de trabajo: sin acceso, lleva a la entrada y recuerda a dónde iba. */
export async function requirePageAccess(path: string): Promise<void> {
  try { await requireAccess(); }
  catch (error) {
    if (error instanceof UnauthenticatedError || error instanceof ConfigurationError) redirect(`/login?next=${encodeURIComponent(path)}`);
    throw error;
  }
}
