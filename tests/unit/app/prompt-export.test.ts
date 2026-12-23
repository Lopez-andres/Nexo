import { describe, expect, it } from "vitest";
import { createMarkdownDownload, createMarkdownFilename } from "@/app/prompts/export";
import { findDataMarkers, splitDataMarkers } from "@/app/_components/data-markers";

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

  it("NEXO-PROMPT-613: names the file after the title, without a version number", () => {
    expect(createMarkdownFilename("Plan: viaje / Cali")).toBe("Plan-viaje-Cali.md");
  });

  it("uses a fallback when the title contains only filename punctuation", () => {
    expect(createMarkdownFilename("../:*?")).toBe("prompt.md");
  });

  it("keeps the downloaded Markdown text exact and declares UTF-8 Markdown", async () => {
    const content = "# Versión\n\nTexto [DATO: ciudad]";
    const download = createMarkdownDownload(content, "Proyecto");

    expect(download.filename).toBe("Proyecto.md");
    expect(download.blob.type).toBe("text/markdown;charset=utf-8");
    expect(await download.blob.text()).toBe(content);
  });
});
