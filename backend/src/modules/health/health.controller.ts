import { Controller, Get, Inject } from "@nestjs/common";
import { Public } from "../../common/public.decorator.js";
import { UserDatabase } from "../../database/user-database.service.js";

@Controller("health")
export class HealthController {
  constructor(@Inject(UserDatabase) private readonly database: UserDatabase) {}

  @Public()
  @Get()
  async check() {
    await this.database.ping();
    return { status: "ok" };
  }
}
