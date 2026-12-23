-- Un solo texto vigente por prompt (ADR-008). No borra ninguna fila.

-- El análisis guarda el número que tenía el texto cuando lo leyó.
ALTER TABLE "prompt_analyses" ADD COLUMN "source_number" INTEGER;

UPDATE "prompt_analyses" AS a
SET "source_number" = v."number"
FROM "prompt_versions" AS v
WHERE v."id" = a."source_version_id";

ALTER TABLE "prompt_analyses" ALTER COLUMN "source_number" SET NOT NULL;

-- `updated_at` pasa a ser la última actividad del prompt (crear, editar o
-- analizar); hasta ahora las versiones y los análisis no la movían.
UPDATE "prompt_projects" AS p
SET "updated_at" = GREATEST(
  p."updated_at",
  (SELECT MAX(v."created_at") FROM "prompt_versions" AS v WHERE v."project_id" = p."id"),
  (SELECT MAX(a."created_at") FROM "prompt_analyses" AS a WHERE a."project_id" = p."id")
);
