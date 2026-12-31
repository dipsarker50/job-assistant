import { Inject, Injectable, type OnApplicationBootstrap } from "@nestjs/common";
import { QueueService } from "../../queue/queue.service.js";
import { AlertsService } from "../schedules/alerts.service.js";
import { ScoringService } from "./scoring.service.js";

@Injectable()
export class ScoringWorker implements OnApplicationBootstrap {
  constructor(
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(ScoringService) private readonly scoring: ScoringService,
    @Inject(AlertsService) private readonly alerts: AlertsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.work("score", 3, async ({ userId }) => {
      const continueAt = await this.scoring.scoreWaiting(userId);
      if (continueAt) await this.queue.send("score", { userId }, continueAt);
      await this.alerts.sendFinished(userId);
    });
  }
}
