import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const VERSION = 1;
const IV_BYTES = 12;
const TAG_BYTES = 16;

/**
 * AES-256-GCM. Stored as: version (1) | iv (12) | tag (16) | encrypted text.
 *
 * The owner and provider are bound to the result, so a stored key copied onto
 * another user's row cannot be decrypted there.
 */
export class CredentialCipher {
  private readonly key: Buffer;

  constructor(base64Key: string) {
    this.key = Buffer.from(base64Key, "base64");
  }

  encrypt(secret: string, userId: string, provider: string): Uint8Array<ArrayBuffer> {
    const iv = randomBytes(IV_BYTES);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    cipher.setAAD(context(userId, provider));
    const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
    return new Uint8Array(Buffer.concat([Buffer.from([VERSION]), iv, cipher.getAuthTag(), body]));
  }

  decrypt(stored: Uint8Array, userId: string, provider: string): string {
    const data = Buffer.from(stored);
    if (data[0] !== VERSION) throw new Error("Unknown credential format");
    const tagStart = 1 + IV_BYTES;
    const bodyStart = tagStart + TAG_BYTES;
    const decipher = createDecipheriv("aes-256-gcm", this.key, data.subarray(1, tagStart), {
      authTagLength: TAG_BYTES,
    });
    decipher.setAAD(context(userId, provider));
    decipher.setAuthTag(data.subarray(tagStart, bodyStart));
    return Buffer.concat([decipher.update(data.subarray(bodyStart)), decipher.final()]).toString("utf8");
  }
}

function context(userId: string, provider: string): Buffer {
  return Buffer.from(JSON.stringify([userId, provider]));
}
