/** Lo que hay que guardar antes de cerrar la sesión: después ya no se puede. */
type Task = () => Promise<boolean>;

const tasks = new Set<Task>();

export function onBeforeSignOut(task: Task): void {
  tasks.add(task);
}

/** `true` si todo quedó guardado. */
export async function saveBeforeSignOut(): Promise<boolean> {
  return (await Promise.all([...tasks].map((task) => task().catch(() => false)))).every(Boolean);
}
