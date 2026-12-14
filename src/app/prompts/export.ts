const DATA_MARKER_PATTERN = /\[DATO:[^\]\r\n]*\]/gi;

export function findDataMarkers(content: string): string[] {
  return [...content.matchAll(DATA_MARKER_PATTERN)].map(([marker]) => marker);
}

export function createMarkdownFilename(projectName: string, versionNumber: number): string {
  const safeName = projectName
    .replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, "-")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "") || "prompt";

  return `${safeName}-v${versionNumber}.md`;
}

export function createMarkdownDownload(content: string, projectName: string, versionNumber: number) {
  return {
    filename: createMarkdownFilename(projectName, versionNumber),
    blob: new Blob([content], { type: "text/markdown;charset=utf-8" }),
  };
}
