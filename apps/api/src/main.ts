import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { AppModule } from './app.module.js';
import type { EnvironmentVariables } from './config/environment.js';
import { enableCors } from './cors.js';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get<ConfigService<EnvironmentVariables, true>>(ConfigService);
  enableCors(app, config.get('CORS_ORIGIN', { infer: true }));
  await app.listen(config.get('PORT', { infer: true }));
}

void bootstrap();
