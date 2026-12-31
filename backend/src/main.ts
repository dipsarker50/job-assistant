import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { toNodeHandler } from "better-auth/node";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { AppModule } from "./app.module.js";
import { ENV, type Env } from "./config/env.js";
import { AUTH, type Auth } from "./modules/auth/auth.config.js";

const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
const env = app.get<Env>(ENV);

app.use(helmet());

// Better Auth reads the raw request, so it must run before the JSON parser.
const handleAuth = toNodeHandler(app.get<Auth>(AUTH, { strict: false }));
app.use((request: Request, response: Response, next: NextFunction) =>
  request.path.startsWith("/api/auth/") ? handleAuth(request, response) : next(),
);

app.useBodyParser("json", { limit: "512kb" });
// Uploaded files. Caddy allows this size only on the upload routes.
app.useBodyParser("raw", { type: "application/octet-stream", limit: "5mb" });
app.setGlobalPrefix("api");
app.enableShutdownHooks();
await app.listen(env.PORT, "0.0.0.0");
