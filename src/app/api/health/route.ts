import { buildHealthReport, defaultHealthDependencies } from "@/health/health";
import { pingDatabase } from "@/infrastructure/composition";

// Siempre se evalúa en cada petición: la salud no debe quedar en caché.
export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  const report = await buildHealthReport(
    defaultHealthDependencies(pingDatabase),
  );
  return Response.json(report, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}
