-- CreateTable
CREATE TABLE "prompt_analyses" (
    "id" UUID NOT NULL,
    "project_id" UUID NOT NULL,
    "source_version_id" UUID NOT NULL,
    "provider_type" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "sections" JSONB NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "prompt_analyses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "prompt_analyses_project_id_created_at_idx" ON "prompt_analyses"("project_id", "created_at" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "prompt_versions_project_id_id_key" ON "prompt_versions"("project_id", "id");

-- AddForeignKey
ALTER TABLE "prompt_analyses" ADD CONSTRAINT "prompt_analyses_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "prompt_projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "prompt_analyses" ADD CONSTRAINT "prompt_analyses_project_id_source_version_id_fkey" FOREIGN KEY ("project_id", "source_version_id") REFERENCES "prompt_versions"("project_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Amplify: sin políticas ni permisos, la Data API no llega a estas tablas.
ALTER TABLE "prompt_analyses" ENABLE ROW LEVEL SECURITY;
