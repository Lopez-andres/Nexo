CREATE TABLE "prompt_section_decisions" (
  "analysis_id" UUID NOT NULL,
  "section_key" TEXT NOT NULL,
  "state" TEXT NOT NULL,
  "selected_options" JSONB NOT NULL,
  "custom_text" TEXT,
  "edited_text" TEXT,
  CONSTRAINT "prompt_section_decisions_pkey" PRIMARY KEY ("analysis_id", "section_key"),
  CONSTRAINT "prompt_section_decisions_analysis_id_fkey" FOREIGN KEY ("analysis_id") REFERENCES "prompt_analyses"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE TABLE "prompt_draft_settings" (
  "analysis_id" UUID NOT NULL PRIMARY KEY,
  "max_words" INTEGER,
  "exclude_structured" BOOLEAN NOT NULL DEFAULT true,
  CONSTRAINT "prompt_draft_settings_analysis_id_fkey" FOREIGN KEY ("analysis_id") REFERENCES "prompt_analyses"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Amplify: sin políticas ni permisos, la Data API no llega a estas tablas.
ALTER TABLE "prompt_section_decisions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "prompt_draft_settings" ENABLE ROW LEVEL SECURITY;
