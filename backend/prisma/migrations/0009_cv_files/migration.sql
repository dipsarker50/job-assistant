-- AlterTable
ALTER TABLE "cvs" ADD COLUMN     "contact" JSONB,
ADD COLUMN     "design" TEXT,
ADD COLUMN     "show_photo" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "cv_files" (
    "id" UUID NOT NULL,
    "user_id" TEXT NOT NULL,
    "cv_id" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "content_type" TEXT NOT NULL,
    "content" BYTEA NOT NULL,
    "size" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "cv_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "cv_files_user_id_idx" ON "cv_files"("user_id");

-- CreateIndex
CREATE UNIQUE INDEX "cv_files_cv_id_kind_name_key" ON "cv_files"("cv_id", "kind", "name");

-- AddForeignKey
ALTER TABLE "cv_files" ADD CONSTRAINT "cv_files_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cv_files" ADD CONSTRAINT "cv_files_cv_id_fkey" FOREIGN KEY ("cv_id") REFERENCES "cvs"("id") ON DELETE CASCADE ON UPDATE CASCADE;


-- Access rules: each user reaches only their own rows (see 0001_foundation).
GRANT SELECT, INSERT, UPDATE, DELETE ON "cv_files" TO portal_app;
ALTER TABLE "cv_files" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "cv_files" FORCE ROW LEVEL SECURITY;
CREATE POLICY own_rows ON "cv_files" TO portal_app
  USING ("user_id" = current_setting('app.user_id', true))
  WITH CHECK (
    "user_id" = current_setting('app.user_id', true)
    AND EXISTS (SELECT 1 FROM "cvs" WHERE "cvs"."id" = "cv_id")
  );
