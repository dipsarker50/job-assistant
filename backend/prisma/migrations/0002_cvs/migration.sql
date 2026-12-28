-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN     "ai_model" TEXT,
ADD COLUMN     "ai_provider" TEXT;

-- CreateTable
CREATE TABLE "cvs" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "tailor_mode" TEXT NOT NULL DEFAULT 'manual',
    "profile" JSONB,
    "profile_confirmed_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "cvs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cv_versions" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "cv_id" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "source" TEXT NOT NULL,
    "blocks" JSONB NOT NULL DEFAULT '[]',
    "pdf" BYTEA,
    "error" TEXT,
    "error_line" INTEGER,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cv_versions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cvs_user_id_idx" ON "cvs"("user_id");

-- CreateIndex
CREATE INDEX "cv_versions_user_id_idx" ON "cv_versions"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "cv_versions_cv_id_number_key" ON "cv_versions"("cv_id", "number");

-- AddForeignKey
ALTER TABLE "cvs" ADD CONSTRAINT "cvs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_versions" ADD CONSTRAINT "cv_versions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_versions" ADD CONSTRAINT "cv_versions_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Access rules: each user reaches only their own rows (see 0001_foundation).
GRANT SELECT, INSERT, UPDATE, DELETE ON "cvs", "cv_versions" TO portal_app;

ALTER TABLE "cvs"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cvs"         FORCE ROW LEVEL SECURITY;
ALTER TABLE "cv_versions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cv_versions" FORCE ROW LEVEL SECURITY;

CREATE POLICY own_rows ON "cvs" TO portal_app
  USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK ("user_id" = current_setting('app.user_id', true));

-- A version must also belong to a CV the same user owns.
CREATE POLICY own_rows ON "cv_versions" TO portal_app
  USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND EXISTS (SELECT 1 FROM "cvs" WHERE "cvs"."id" = "cv_id")
  );

-- One default CV per user.
CREATE UNIQUE INDEX "cvs_one_default" ON "cvs" ("user_id") WHERE "is_default";
ALTER TABLE "cvs" ADD CONSTRAINT "cvs_tailor_mode" CHECK ("tailor_mode" IN ('manual', 'auto'));
