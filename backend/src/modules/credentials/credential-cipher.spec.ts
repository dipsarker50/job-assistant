import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { CredentialCipher } from "./credential-cipher.js";

const newCipher = () => new CredentialCipher(randomBytes(32).toString("base64"));

describe("CredentialCipher", () => {
  it("returns the original secret", () => {
    const cipher = newCipher();
    const stored = cipher.encrypt("sk-secret-é", "user-1", "openai");
    expect(cipher.decrypt(stored, "user-1", "openai")).toBe("sk-secret-é");
  });

  it("does not contain the secret and differs each time", () => {
    const cipher = newCipher();
    const first = Buffer.from(cipher.encrypt("sk-secret", "user-1", "openai"));
    const second = Buffer.from(cipher.encrypt("sk-secret", "user-1", "openai"));
    expect(first.includes("sk-secret")).toBe(false);
    expect(first.equals(second)).toBe(false);
  });

  it("rejects another user, another provider, another key and tampering", () => {
    const cipher = newCipher();
    const stored = cipher.encrypt("sk-secret", "user-1", "openai");
    expect(() => cipher.decrypt(stored, "user-2", "openai")).toThrow();
    expect(() => cipher.decrypt(stored, "user-1", "apify")).toThrow();
    expect(() => newCipher().decrypt(stored, "user-1", "openai")).toThrow();
    const changed = Uint8Array.from(stored);
    changed[changed.length - 1]! ^= 1;
    expect(() => cipher.decrypt(changed, "user-1", "openai")).toThrow();
  });
});
