-- AlterTable
ALTER TABLE "user_settings" ADD COLUMN     "alert_code_expires" TIMESTAMPTZ,
ADD COLUMN     "alert_code_hash" TEXT,
ADD COLUMN     "alert_email" TEXT,
ADD COLUMN     "new_alert_email" TEXT;
