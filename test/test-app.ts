import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Clock } from '../src/application/clock';
import { AppModule } from '../src/app.module';
import { applyCors } from '../src/transport/cors';

export async function createTestApp(options?: {
  clock?: Clock;
}): Promise<INestApplication> {
  const directory = mkdtempSync(join(tmpdir(), 'tictactoe-'));
  process.env.DATABASE_PATH = join(directory, 'test.sqlite');
  const builder = Test.createTestingModule({ imports: [AppModule] });
  if (options?.clock) {
    builder.overrideProvider(Clock).useValue(options.clock);
  }
  const moduleRef = await builder.compile();
  const app = moduleRef.createNestApplication();
  applyCors(app);
  await app.init();
  return app;
}
