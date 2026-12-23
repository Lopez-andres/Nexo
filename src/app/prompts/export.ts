const DATA_MARKER_PATTERN = /\[DATO:[^\]\r\n]*\]/gi;

export function findDataMarkers(content: string): string[] {
  return [...content.matchAll(DATA_MARKER_PATTERN)].map(([marker]) => marker);
}

export function createMarkdownFilename(projectName: string, versionNumber: number): string {
  const safeName = projectName
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
  return `${trimDashesAndDots(safeName) || "prompt"}-v${versionNumber}.md`;
}

function trimDashesAndDots(value: string): string {
  let start = 0;
  let end = value.length;
  while (start < end && (value[start] === "-" || value[start] === ".")) start++;
  while (end > start && (value[end - 1] === "-" || value[end - 1] === ".")) end--;
  return value.slice(start, end);
}

export function createMarkdownDownload(content: string, projectName: string, versionNumber: number) {
  return {
    filename: createMarkdownFilename(projectName, versionNumber),
    blob: new Blob([content], { type: "text/markdown;charset=utf-8" }),
  };
}
