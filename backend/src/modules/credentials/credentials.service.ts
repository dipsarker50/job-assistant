import { Inject, Injectable } from "@nestjs/common";
import { ENV, type Env } from "../../config/env.js";
import { UserDatabase } from "../../database/user-database.service.js";
import { CredentialCipher } from "./credential-cipher.js";
import type { Provider } from "./dto/save-credential.dto.js";

/** What the website may see. The key itself is never sent back. */
const visibleFields = { provider: true, lastFour: true, updatedAt: true } as const;

@Injectable()
export class CredentialsService {
  private readonly cipher: CredentialCipher;

  constructor(
    @Inject(ENV) env: Env,
    @Inject(UserDatabase) private readonly database: UserDatabase,
  ) {
    this.cipher = new CredentialCipher(env.CREDENTIALS_KEY);
  }

  list(userId: string) {
    return this.database.run(userId, (tx) =>
      tx.apiCredential.findMany({
        where: { userId },
        select: visibleFields,
        orderBy: { provider: "asc" },
      }),
    );
  }

  save(userId: string, provider: Provider, secret: string) {
    const data = {
      ciphertext: this.cipher.encrypt(secret, userId, provider),
      lastFour: secret.slice(-4),
    };
    return this.database.run(userId, async (tx) => {
      const saved = await tx.apiCredential.upsert({
        where: { userId_provider: { userId, provider } },
        create: { userId, provider, ...data },
        update: data,
        select: visibleFields,
      });
      await tx.auditLog.create({ data: { userId, action: "credential.saved", detail: { provider } } });
      return saved;
    });
  }

  /** For calling the provider. Never return this from a controller. */
  async reveal(userId: string, provider: Provider): Promise<string | null> {
    const saved = await this.database.run(userId, (tx) =>
      tx.apiCredential.findUnique({
        where: { userId_provider: { userId, provider } },
        select: { ciphertext: true },
      }),
    );
    return saved && this.cipher.decrypt(saved.ciphertext, userId, provider);
  }

  async remove(userId: string, provider: Provider): Promise<void> {
    await this.database.run(userId, async (tx) => {
      const { count } = await tx.apiCredential.deleteMany({ where: { userId, provider } });
      if (count === 0) return;
      await tx.auditLog.create({
        data: { userId, action: "credential.removed", detail: { provider } },
      });
    });
  }
}
