-- Finding jobs with a CV: what to look for is kept with the CV, and one search covers several websites.
ALTER TABLE "cvs" ADD COLUMN "search_plan" JSONB;
ALTER TABLE "job_searches" ADD COLUMN "runs" JSONB, ADD COLUMN "left_out" INTEGER NOT NULL DEFAULT 0;
