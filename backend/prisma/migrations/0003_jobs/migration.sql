-- CreateTable
CREATE TABLE "job_searches" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "cv_id" UUID,
    "source" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "max_jobs" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'running',
    "error" TEXT,
    "apify_run_id" TEXT,
    "found" INTEGER NOT NULL DEFAULT 0,
    "added" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finished_at" TIMESTAMPTZ,

    CONSTRAINT "job_searches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "jobs" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "search_id" UUID,
    "cv_id" UUID,
    "source" TEXT NOT NULL,
    "external_id" TEXT,
    "fingerprint" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "company" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "salary" TEXT,
    "skills" TEXT[],
    "seniority" TEXT,
    "employment_type" TEXT,
    "posted_at" DATE,
    "deadline" DATE,
    "apply_url" TEXT,
    "job_url" TEXT,
    "status" TEXT NOT NULL DEFAULT 'open',
    "seen_at" TIMESTAMPTZ,
    "applied_at" TIMESTAMPTZ,
    "scoring" TEXT NOT NULL DEFAULT 'pending',
    "scoring_error" TEXT,
    "score" INTEGER,
    "evaluation" JSONB,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "job_searches_user_id_created_at_idx" ON "job_searches"("user_id", "created_at");

-- CreateIndex
CREATE INDEX "jobs_user_id_status_created_at_idx" ON "jobs"("user_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_user_id_fingerprint_key" ON "jobs"("user_id", "fingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "jobs_user_id_source_external_id_key" ON "jobs"("user_id", "source", "external_id");

-- AddForeignKey
ALTER TABLE "job_searches" ADD CONSTRAINT "job_searches_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_searches" ADD CONSTRAINT "job_searches_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_search_id_fkey" FOREIGN KEY ("search_id") REFERENCES "job_searches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Access rules: each user reaches only their own rows (see 0001_foundation).
GRANT SELECT, INSERT, UPDATE, DELETE ON "job_searches", "jobs" TO portal_app;

ALTER TABLE "job_searches" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "job_searches" FORCE ROW LEVEL SECURITY;
ALTER TABLE "jobs"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "jobs"         FORCE ROW LEVEL SECURITY;

-- Linked rows must belong to the same user.
CREATE POLICY own_rows ON "job_searches" TO portal_app
  USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND ("cv_id" IS NULL OR EXISTS (SELECT 1 FROM "cvs" WHERE "cvs"."id" = "cv_id"))
  );
CREATE POLICY own_rows ON "jobs" TO portal_app
  USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND ("cv_id" IS NULL OR EXISTS (SELECT 1 FROM "cvs" WHERE "cvs"."id" = "cv_id"))
    AND ("search_id" IS NULL OR EXISTS (SELECT 1 FROM "job_searches" s WHERE s."id" = "search_id"))
  );

ALTER TABLE "job_searches" ADD CONSTRAINT "job_searches_status" CHECK ("status" IN ('running', 'done', 'failed'));
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_status"
  CHECK ("status" IN ('open', 'applied', 'interview', 'offer', 'rejected', 'hidden'));
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_scoring" CHECK ("scoring" IN ('pending', 'done', 'failed'));
ALTER TABLE "jobs" ADD CONSTRAINT "jobs_score" CHECK ("score" BETWEEN 0 AND 100);

-- One search at a time for each user.
CREATE UNIQUE INDEX "job_searches_one_running" ON "job_searches" ("user_id") WHERE "status" = 'running';

-- Background work queue. pg-boss creates its own tables here. They hold only ids.
CREATE SCHEMA "queue";
GRANT USAGE, CREATE ON SCHEMA "queue" TO portal_app;
