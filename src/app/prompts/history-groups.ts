export interface HistoryItem { readonly id: string; readonly title: string }
export interface HistoryGroup { readonly label: string; readonly items: readonly HistoryItem[] }

const dayFormat = new Intl.DateTimeFormat("es", { day: "numeric", month: "short", year: "numeric" });
const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

/**
 * Agrupa por día de la última actividad (NEXO-UI-017): «Hoy», «Ayer» y
 * después la fecha. Recibe los prompts del más reciente al más antiguo.
 */
export function groupByDay(prompts: readonly { readonly id: string; readonly name: string; readonly updatedAt: Date }[], now: Date): HistoryGroup[] {
  // Restar un día al calendario, no 24 horas: los cambios de hora no mueven «Ayer».
  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  const groups = new Map<string, { label: string; items: HistoryItem[] }>();
  for (const { id, name, updatedAt } of prompts) {
    const key = dayKey(updatedAt);
    const label = key === dayKey(now) ? "Hoy" : key === dayKey(yesterday) ? "Ayer" : dayFormat.format(updatedAt);
    const group = groups.get(key) ?? { label, items: [] };
    group.items.push({ id, title: name });
    groups.set(key, group);
  }
  return [...groups.values()];
}
