-- PDF and Word CVs are read for their facts only. People apply with their own file.
ALTER TABLE "cvs" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'latex';
UPDATE "cvs" SET "kind" = 'file' WHERE "design" IS NOT NULL;

-- The PDFs we made from these CVs, and the photos added to them. The uploaded files stay.
DELETE FROM "cv_versions" USING "cvs" WHERE "cvs"."id" = "cv_versions"."cv_id" AND "cvs"."kind" = 'file';
DELETE FROM "cv_files" USING "cvs"
  WHERE "cvs"."id" = "cv_files"."cv_id" AND "cvs"."kind" = 'file' AND "cv_files"."kind" = 'picture';

ALTER TABLE "cvs" DROP COLUMN "contact", DROP COLUMN "design", DROP COLUMN "show_photo";
