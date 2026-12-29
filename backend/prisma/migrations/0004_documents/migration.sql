-- AlterTable
ALTER TABLE "jobs" ADD COLUMN     "history" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "notes" TEXT NOT NULL DEFAULT '';

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "job_id" UUID NOT NULL,
    "cv_id" UUID,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "error" TEXT,
    "request" JSONB,
    "draft" JSONB,
    "source" TEXT,
    "content" BYTEA,
    "content_type" TEXT,
    "size" INTEGER NOT NULL DEFAULT 0,
    "approved_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "documents_user_id_idx" ON "documents"("user_id");

-- CreateIndex
CREATE INDEX "documents_job_id_created_at_idx" ON "documents"("job_id", "created_at");

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Access rules: each user reaches only their own rows (see 0001_foundation).
GRANT SELECT, INSERT, UPDATE, DELETE ON "documents" TO portal_app;
ALTER TABLE "documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "documents" FORCE ROW LEVEL SECURITY;

-- Linked rows must belong to the same user.
CREATE POLICY own_rows ON "documents" TO portal_app
  USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND EXISTS (SELECT 1 FROM "jobs" WHERE "jobs"."id" = "job_id")
    AND ("cv_id" IS NULL OR EXISTS (SELECT 1 FROM "cvs" WHERE "cvs"."id" = "cv_id"))
  );

ALTER TABLE "documents" ADD CONSTRAINT "documents_kind" CHECK ("kind" IN ('cv', 'letter', 'upload'));
ALTER TABLE "documents" ADD CONSTRAINT "documents_status" CHECK ("status" IN ('pending', 'ready', 'failed'));

-- AI writes one CV and one letter at a time for each job.
CREATE UNIQUE INDEX "documents_one_pending" ON "documents" ("job_id", "kind") WHERE "status" = 'pending';
