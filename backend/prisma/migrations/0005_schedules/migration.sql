-- AlterTable
ALTER TABLE "job_searches" ADD COLUMN     "notified_at" TIMESTAMPTZ,
ADD COLUMN     "schedule_id" UUID;

-- CreateTable
CREATE TABLE "search_schedules" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "cv_id" UUID,
    "source" TEXT NOT NULL,
    "keyword" TEXT NOT NULL,
    "filters" JSONB NOT NULL,
    "max_jobs" INTEGER NOT NULL,
    "time" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "email" BOOLEAN NOT NULL DEFAULT true,
    "next_run_at" TIMESTAMPTZ NOT NULL,
    "error" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "search_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "search_schedules_user_id_idx" ON "search_schedules"("user_id");

-- CreateIndex
CREATE INDEX "search_schedules_enabled_next_run_at_idx" ON "search_schedules"("enabled", "next_run_at");

-- CreateIndex
CREATE INDEX "job_searches_schedule_id_created_at_idx" ON "job_searches"("schedule_id", "created_at");

-- AddForeignKey
ALTER TABLE "job_searches" ADD CONSTRAINT "job_searches_schedule_id_fkey" FOREIGN KEY ("schedule_id") REFERENCES "search_schedules"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_schedules" ADD CONSTRAINT "search_schedules_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "search_schedules" ADD CONSTRAINT "search_schedules_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Access rules: each user reaches only their own rows (see 0001_foundation).
GRANT SELECT, INSERT, UPDATE, DELETE ON "search_schedules" TO portal_app;
ALTER TABLE "search_schedules" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "search_schedules" FORCE ROW LEVEL SECURITY;

-- Linked rows must belong to the same user.
CREATE POLICY own_rows ON "search_schedules" TO portal_app
  USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND ("cv_id" IS NULL OR EXISTS (SELECT 1 FROM "cvs" WHERE "cvs"."id" = "cv_id"))
  );
DROP POLICY own_rows ON "job_searches";
CREATE POLICY own_rows ON "job_searches" TO portal_app
  USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND ("cv_id" IS NULL OR EXISTS (SELECT 1 FROM "cvs" WHERE "cvs"."id" = "cv_id"))
    AND ("schedule_id" IS NULL OR EXISTS (SELECT 1 FROM "search_schedules" s WHERE s."id" = "schedule_id"))
  );

-- The worker must find due searches of all users, which row-level security prevents.
-- This function runs as the owner and gives away nothing but ids.
CREATE FUNCTION due_schedules() RETURNS TABLE ("id" UUID, "user_id" TEXT)
  LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog
  AS $$
    SELECT s."id", s."user_id" FROM public."search_schedules" s
    WHERE s."enabled" AND s."next_run_at" <= now()
    ORDER BY s."next_run_at" LIMIT 100
  $$;
REVOKE ALL ON FUNCTION due_schedules() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION due_schedules() TO portal_app;
