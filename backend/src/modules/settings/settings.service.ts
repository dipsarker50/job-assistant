import { Inject, Injectable } from "@nestjs/common";
import { UserDatabase } from "../../database/user-database.service.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { nextRun } from "../schedules/next-run.js";
import type { UpdateSettingsDto } from "./dto/update-settings.dto.js";

const visibleFields = {
  timezone: true,
  qualifyThreshold: true,
  aiProvider: true,
  aiModel: true,
  backupProvider: true,
  backupModel: true,
  alertEmail: true,
  newAlertEmail: true,
} as const;

@Injectable()
export class SettingsService {
  constructor(@Inject(UserDatabase) private readonly database: UserDatabase) {}

  /** Creates the default settings the first time they are needed. */
  get(userId: string) {
    return this.database.run(userId, (tx) => getOrCreate(tx, userId));
  }

  update(userId: string, data: UpdateSettingsDto) {
    return this.database.run(userId, async (tx) => {
      const before = await getOrCreate(tx, userId);
      const settings = await tx.userSettings.update({ where: { userId }, data, select: visibleFields });
      if (before.timezone !== settings.timezone) await moveSchedules(tx, userId, settings.timezone);
      return settings;
    });
  }
}

/** A page can ask several times at once, so creating them twice must not be an error. */
async function getOrCreate(tx: Prisma.TransactionClient, userId: string) {
  await tx.userSettings.createMany({ data: [{ userId }], skipDuplicates: true });
  return tx.userSettings.findUniqueOrThrow({ where: { userId }, select: visibleFields });
}

/** Daily searches keep their clock time in the new timezone. */
async function moveSchedules(tx: Prisma.TransactionClient, userId: string, timezone: string): Promise<void> {
  const schedules = await tx.searchSchedule.findMany({ where: { userId }, select: { id: true, time: true } });
  for (const { id, time } of schedules) {
    await tx.searchSchedule.update({
      where: { id, userId },
      data: { nextRunAt: nextRun(time, timezone) },
      select: { id: true },
    });
  }
}
