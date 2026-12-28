import { Module } from "@nestjs/common";
import { ConfigModule } from "./config/config.module.js";
import { DatabaseModule } from "./database/database.module.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { CredentialsModule } from "./modules/credentials/credentials.module.js";
import { HealthController } from "./modules/health/health.controller.js";
import { SettingsModule } from "./modules/settings/settings.module.js";

@Module({
  imports: [ConfigModule, DatabaseModule, AuthModule, CredentialsModule, SettingsModule],
  controllers: [HealthController],
})
export class AppModule {}
