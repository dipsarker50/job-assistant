import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { WorkerModule } from "./worker.module.js";

// Runs searches, daily schedules, scoring and writing in the background. It opens no port.
const worker = await NestFactory.createApplicationContext(WorkerModule);
worker.enableShutdownHooks();
