import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  // Migrations run as the owner role. The running API never receives this URL.
  datasource: { url: process.env.MIGRATE_DATABASE_URL ?? "" },
});
