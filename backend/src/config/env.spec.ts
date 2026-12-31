import { describe, expect, it } from "vitest";
import { loadEnv } from "./env.js";

const base = {
  APP_ORIGIN: "http://localhost:3000",
  AUTH_DATABASE_URL: "x",
  APP_DATABASE_URL: "x",
  BETTER_AUTH_SECRET: "x".repeat(64),
  CREDENTIALS_KEY: Buffer.alloc(32, 1).toString("base64"),
  LATEX_URL: "http://localhost:1",
};
const empty = { SMTP_HOST: "", SMTP_PORT: "", SMTP_USER: "", SMTP_PASSWORD: "", MAIL_FROM: "" };

describe("email settings", () => {
  it("uses the test mailbox when nothing is filled in", () => {
    for (const source of [base, { ...base, ...empty }]) {
      const env = loadEnv(source);
      expect(env.SMTP_USER).toBeUndefined();
      expect(env).toMatchObject({
        SMTP_HOST: "mailpit",
        SMTP_PORT: 1025,
        MAIL_FROM: "Job Assistant <no-reply@localhost>",
      });
    }
  });

  it("needs only the address and the app password for Gmail", () => {
    const filled = { SMTP_USER: "me@example.com", SMTP_PASSWORD: "abcd efgh ijkl mnop" };
    expect(loadEnv({ ...base, ...empty, ...filled })).toMatchObject({
      SMTP_HOST: "smtp.gmail.com",
      SMTP_PORT: 465,
      SMTP_USER: "me@example.com",
      SMTP_PASSWORD: "abcdefghijklmnop",
      MAIL_FROM: "Job Assistant <me@example.com>",
    });
  });

  it("keeps the settings of another provider", () => {
    const other = {
      SMTP_HOST: "mail.example.com",
      SMTP_PORT: "587",
      SMTP_USER: "me",
      SMTP_PASSWORD: "two words",
      MAIL_FROM: "Jobs <jobs@example.com>",
    };
    expect(loadEnv({ ...base, ...other })).toMatchObject({ ...other, SMTP_PORT: 587 });
  });

  it("refuses a port that is not a number", () => {
    expect(() => loadEnv({ ...base, SMTP_PORT: "mail" })).toThrow("SMTP_PORT");
  });
});

describe("on a server", () => {
  const server = {
    ...base,
    APP_ORIGIN: "https://jobs.example.com",
    SMTP_USER: "me@example.com",
    SMTP_PASSWORD: "abcd",
  };

  it("starts with a real email account", () => {
    expect(loadEnv(server)).toMatchObject({ SMTP_HOST: "smtp.gmail.com" });
  });

  it("does not start without one", () => {
    expect(() => loadEnv({ ...server, SMTP_USER: "", SMTP_PASSWORD: "" })).toThrow(
      /SMTP_USER[^]*SMTP_PASSWORD/,
    );
  });

  it.each(["AI_TEST_URL", "APIFY_TEST_URL", "HIMALAYAS_TEST_URL"])("does not start with %s", (name) => {
    expect(() => loadEnv({ ...server, [name]: "http://fake:9000" })).toThrow(name);
    expect(() => loadEnv({ ...base, [name]: "http://fake:9000" })).not.toThrow();
  });
});
