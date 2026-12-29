import "reflect-metadata";
import { Test } from "@nestjs/testing";
import { beforeAll, describe, expect, it } from "vitest";

/** Both programs must be able to build every service they use. Nothing connects yet. */
describe("starting up", () => {
  beforeAll(() => {
    const database = "postgresql://user:password@localhost:1/none";
    Object.assign(process.env, {
      APP_ORIGIN: "http://localhost:3000",
      AUTH_DATABASE_URL: database,
      APP_DATABASE_URL: database,
      BETTER_AUTH_SECRET: "x".repeat(64),
      CREDENTIALS_KEY: Buffer.alloc(32, 1).toString("base64"),
      LATEX_URL: "http://localhost:1",
      SMTP_HOST: "localhost",
      SMTP_PORT: "1",
      MAIL_FROM: "test@localhost",
    });
  });

  it("builds the backend", async () => {
    const { AppModule } = await import("./app.module.js");
    expect(await Test.createTestingModule({ imports: [AppModule] }).compile()).toBeDefined();
  });

  it("builds the worker", async () => {
    const { WorkerModule } = await import("./worker.module.js");
    expect(await Test.createTestingModule({ imports: [WorkerModule] }).compile()).toBeDefined();
  });
});
