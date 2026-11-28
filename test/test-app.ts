import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../src/app.module';
import { applyCors } from '../src/transport/cors';

export async function createTestApp(): Promise<INestApplication> {
  const directory = mkdtempSync(join(tmpdir(), 'tictactoe-'));
  process.env.DATABASE_PATH = join(directory, 'test.sqlite');
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  applyCors(app);
  await app.init();
  return app;
}
