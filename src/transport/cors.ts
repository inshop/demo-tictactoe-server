import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Settings } from '../configuration/settings';

export function applyCors(app: INestApplication): void {
  const config = app.get<ConfigService, ConfigService<Settings, true>>(
    ConfigService,
  );
  app.enableCors({ origin: [config.get('webOrigin', { infer: true })] });
}
