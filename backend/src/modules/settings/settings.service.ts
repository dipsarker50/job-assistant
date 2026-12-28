import { Inject, Injectable } from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import type { UpdateSettingsDto } from "./dto/update-settings.dto.js";

const visibleFields = {
  timezone: true,
  qualifyThreshold: true,
  aiProvider: true,
  aiModel: true,
} as const;

@Injectable()
export class SettingsService {
  constructor(@Inject(UserDatabase) private readonly database: UserDatabase) {}

  /** Creates the default settings the first time they are needed. */
  get(userId: string) {
    return this.database.run(userId, (tx) =>
      tx.userSettings.upsert({
        where: { userId },
        create: { userId },
        update: {},
        select: visibleFields,
      }),
    );
  }

  update(userId: string, data: UpdateSettingsDto) {
    return this.database.run(userId, (tx) =>
      tx.userSettings.upsert({
        where: { userId },
        create: { userId, ...data },
        update: data,
        select: visibleFields,
      }),
    );
  }
}
