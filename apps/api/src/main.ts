import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { type AppConfig, CONFIG } from './config';
import { setupApp } from './setup';

const app = await NestFactory.create<NestExpressApplication>(AppModule);
const config = app.get<AppConfig>(CONFIG);
setupApp(app, config);
await app.listen(config.PORT);
console.log(`atlas api listening on http://localhost:${config.PORT}/api`);
