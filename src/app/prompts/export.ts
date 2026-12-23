/** Nombre del archivo: el título del prompt, sin caracteres que un sistema rechace. */
export function createMarkdownFilename(title: string): string {
  const safeName = title
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return `${trimDashesAndDots(safeName) || "prompt"}.md`;
}

function trimDashesAndDots(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && (value[start] === "-" || value[start] === ".")) start++;
  while (end > start && (value[end - 1] === "-" || value[end - 1] === ".")) end--;
  return value.slice(start, end);
}

export function createMarkdownDownload(content: string, title: string) {
  return {
    filename: createMarkdownFilename(title),
    blob: new Blob([content], { type: "text/markdown;charset=utf-8" }),
  };
}
