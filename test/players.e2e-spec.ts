import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { DataSource } from 'typeorm';
import { createTestApp } from './test-app';

describe('POST /players', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a player with a trimmed name and a token', async () => {
    const response = await request(server)
      .post('/players')
      .send({ name: '  Ada  ' });
    const body = response.body as { id: string; name: string; token: string };

    expect(response.status).toBe(201);
    expect(body.name).toBe('Ada');
    expect(body.id).toEqual(expect.any(String));
    expect(body.token).toEqual(expect.any(String));
  });

  it('stores only a 64-hex hash of the token', async () => {
    const response = await request(server)
      .post('/players')
      .send({ name: 'Grace' });
    const { id, token } = response.body as { id: string; token: string };

    const rows = await app
      .get(DataSource)
      .query<{ token_hash: string }[]>(
        'SELECT token_hash FROM players WHERE id = ?',
        [id],
      );

    expect(rows[0]?.token_hash).toMatch(/^[0-9a-f]{64}$/);
    expect(rows[0]?.token_hash).not.toBe(token);
  });

  it.each([
    ['missing', {}],
    ['empty', { name: '' }],
    ['whitespace-only', { name: '   ' }],
    ['21 characters', { name: 'a'.repeat(21) }],
    ['not a string', { name: 5 }],
  ])('answers 400 for a %s name', async (_label, body) => {
    const response = await request(server).post('/players').send(body);

    expect(response.status).toBe(400);
  });
});
