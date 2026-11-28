import { NestFactory } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import type { Settings } from './configuration/settings';
import { applyCors } from './transport/cors';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  applyCors(app);
  const config = app.get<ConfigService, ConfigService<Settings, true>>(
    ConfigService,
  );
  await app.listen(config.get('port', { infer: true }));
}

void bootstrap();
