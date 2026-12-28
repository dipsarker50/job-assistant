import { Global, Module } from "@nestjs/common";
import { AuthDatabase } from "./auth-database.service.js";
import { UserDatabase } from "./user-database.service.js";

@Global()
@Module({
  providers: [AuthDatabase, UserDatabase],
  exports: [AuthDatabase, UserDatabase],
})
export class DatabaseModule {}
