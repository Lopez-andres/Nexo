/** Lo que puede pedir el navegador a la IA. */
export type AiCall = "prompts.analyze" | "prompts.improve" | "skills";

/**
 * Llama a la IA por su ruta (`/api/ai`) y no con una acción de servidor: el
 * navegador ejecuta las acciones una tras otra, y una llamada de minutos
 * dejaría esperando el guardado automático. Un fallo de red lanza un error,
 * que cada sesión convierte en su aviso.
 */
export async function callAi<T>(call: AiCall, input: object): Promise<T> {
  const response = await fetch("/api/ai", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ call, input }),
  });
  // 401 trae su aviso: la sesión terminó.
  if (!response.ok && response.status !== 401) throw new Error(`ai_call_${response.status}`);
  return await response.json() as T;
}
