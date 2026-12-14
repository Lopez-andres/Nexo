import { describe, expect, it } from "vitest";
import { createMarkdownDownload, createMarkdownFilename, findDataMarkers } from "@/app/prompts/export";

describe("prompt export helpers", () => {
  it("detects all closed DATO markers without case sensitivity", () => {
    expect(findDataMarkers("Usa [DATO: ciudad] y [dato: fecha]." )).toEqual([
      "[DATO: ciudad]",
      "[dato: fecha]",
    ]);
  });

  it("ignores text that is not a closed marker", () => {
    expect(findDataMarkers("[DATO sin dos puntos] y [DATO: abierto")).toEqual([]);
  });

  it("creates a safe filename with the active version number", () => {
    expect(createMarkdownFilename("Plan: viaje / Cali", 4)).toBe("Plan-viaje-Cali-v4.md");
  });

  it("uses a fallback when the project name contains only filename punctuation", () => {
    expect(createMarkdownFilename("../:*?", 2)).toBe("prompt-v2.md");
  });

  it("keeps the downloaded Markdown text exact and declares UTF-8 Markdown", async () => {
    const content = "# Versión\n\nTexto [DATO: ciudad]";
    const download = createMarkdownDownload(content, "Proyecto", 3);

    expect(download.filename).toBe("Proyecto-v3.md");
    expect(download.blob.type).toBe("text/markdown;charset=utf-8");
    expect(await download.blob.text()).toBe(content);
  });
});
