import type { INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { IoAdapter } from '@nestjs/platform-socket.io';
import type { Server, ServerOptions } from 'socket.io';
import type { Settings } from '../configuration/settings';

class OriginIoAdapter extends IoAdapter {
  constructor(
    app: INestApplication,
    private readonly origin: string,
  ) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions): Server {
    return super.createIOServer(port, {
      ...options,
      cors: { origin: [this.origin] },
    }) as Server;
  }
}

export function applyCors(app: INestApplication): void {
  const config = app.get<ConfigService, ConfigService<Settings, true>>(
    ConfigService,
  );
  const origin = config.get('webOrigin', { infer: true });
  app.enableCors({ origin: [origin] });
  app.useWebSocketAdapter(new OriginIoAdapter(app, origin));
}
