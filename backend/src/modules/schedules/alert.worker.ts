import { Inject, Injectable, type OnApplicationBootstrap } from "@nestjs/common";
import { QueueService } from "../../queue/queue.service.js";
import { AlertsService } from "./alerts.service.js";

/** Sends emails again that could not be sent before. */
@Injectable()
export class AlertWorker implements OnApplicationBootstrap {
  constructor(
    @Inject(QueueService) private readonly queue: QueueService,
    @Inject(AlertsService) private readonly alerts: AlertsService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    await this.queue.work("alert", 2, ({ userId }) => this.alerts.sendFinished(userId));
  }
}
