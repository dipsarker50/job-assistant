import { Inject, Injectable, type OnApplicationBootstrap } from "@nestjs/common";
import { QueueService } from "../../queue/queue.service.js";
import { ScoringService } from "./scoring.service.js";

@Injectable()
export class ScoringWorker implements OnApplicationBootstrap {
  constructor(
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(ScoringService) private readonly scoring: ScoringService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.work("score", 3, ({ userId }) => this.scoring.scoreWaiting(userId));
  }
}
