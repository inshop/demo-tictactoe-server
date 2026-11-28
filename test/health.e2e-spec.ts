import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from './test-app';

describe('GET /health', () => {
  let app: INestApplication;
  let server: Server;

  beforeAll(async () => {
    app = await createTestApp();
    server = app.getHttpServer() as Server;
  });

  afterAll(async () => {
    await app.close();
  });

  it('answers 200 with status ok', async () => {
    const response = await request(server).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('allows the web origin through CORS', async () => {
    const response = await request(server)
      .get('/health')
      .set('Origin', 'http://localhost:3000');

    expect(response.get('Access-Control-Allow-Origin')).toBe(
      'http://localhost:3000',
    );
  });

  it('does not allow another origin through CORS', async () => {
    const response = await request(server)
      .get('/health')
      .set('Origin', 'http://evil.example');

    expect(response.get('Access-Control-Allow-Origin')).toBeUndefined();
  });
});
