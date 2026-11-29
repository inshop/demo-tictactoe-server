import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { readSettings } from '../src/configuration/settings';
import {
  createGame,
  createPlayer,
  playCells,
  serverOf,
  startPair,
} from './game-setup';
import { FakeClock } from './fake-clock';
import { connect, listen } from './socket-client';
import { createTestApp } from './test-app';

interface GameSummary {
  id: string;
  status: string;
  finishedAt: string;
}

describe('realtime leaving', () => {
  let app: INestApplication;
  let clock: FakeClock;
  let url: string;
  let graceMs: number;

  const listed = async (id: string): Promise<GameSummary | undefined> => {
    const response = await request(serverOf(app)).get('/stats/games');
    return (response.body as GameSummary[]).find((game) => game.id === id);
  };
  const statusOf = async (id: string, token: string): Promise<string> => {
    const response = await request(serverOf(app))
      .get(`/games/${id}`)
      .set('Authorization', `Bearer ${token}`);
    return (response.body as { status: string }).status;
  };

  beforeEach(async () => {
    clock = new FakeClock();
    app = await createTestApp({ clock });
    url = await listen(app);
    graceMs = readSettings(process.env).leaveGraceMs;
  });

  afterEach(async () => {
    await app.close();
  });

  it('tells the stayer after the grace period and lists the game as abandoned', async () => {
    const pair = await startPair(app, url);
    const scheduled = clock.whenScheduled();
    pair.bobSocket.close();
    await scheduled;

    await clock.advance(graceMs - 1);
    expect(await statusOf(pair.gameId, pair.ada.token)).toBe('active');

    await clock.advance(1);
    await pair.adaSocket.next('game:opponent-left');

    expect(await listed(pair.gameId)).toEqual({
      id: pair.gameId,
      status: 'abandoned',
      finishedAt: clock.now().toISOString(),
      xName: 'Ada',
      oName: 'Bob',
      result: null,
      winnerName: null,
    });
    pair.adaSocket.close();
  });

  it('keeps the game and sends no notice after a quick reconnect', async () => {
    const pair = await startPair(app, url);
    const scheduled = clock.whenScheduled();
    pair.bobSocket.close();
    await scheduled;

    const bobAgain = await connect(url, pair.bob.token);
    bobAgain.send('game:join', { gameId: pair.gameId });
    await Promise.all([
      bobAgain.next('game:state'),
      pair.adaSocket.next('game:state'),
    ]);
    await clock.advance(graceMs + 1);
    pair.adaSocket.send('game:move', { gameId: pair.gameId, cell: 0 });
    await pair.adaSocket.next('game:state');

    expect(pair.adaSocket.received('game:opponent-left')).toEqual([]);
    expect(await statusOf(pair.gameId, pair.ada.token)).toBe('active');
    pair.adaSocket.close();
    bobAgain.close();
  });

  it('abandons a waiting game whose creator left', async () => {
    const ada = await createPlayer(app, 'Ada');
    const bob = await createPlayer(app, 'Bob');
    const gameId = await createGame(app, ada);
    const adaSocket = await connect(url, ada.token);
    adaSocket.send('game:join', { gameId });
    await adaSocket.next('game:state');
    const scheduled = clock.whenScheduled();
    adaSocket.close();
    await scheduled;
    await clock.advance(graceMs + 1);

    const response = await request(serverOf(app))
      .post(`/games/${gameId}/join`)
      .set('Authorization', `Bearer ${bob.token}`);

    expect(response.status).toBe(409);
    expect((await listed(gameId))?.status).toBe('abandoned');
  });

  it('tells the stayer of a finished game and keeps the game and stats', async () => {
    const pair = await startPair(app, url);
    await playCells(pair, [0, 3, 1, 4, 2]);
    await Promise.all([
      pair.adaSocket.next('game:over'),
      pair.bobSocket.next('game:over'),
    ]);
    const bodiesOf = async (): Promise<unknown[]> => {
      const stats = await request(serverOf(app)).get('/stats/players');
      const game = await request(serverOf(app))
        .get(`/games/${pair.gameId}`)
        .set('Authorization', `Bearer ${pair.ada.token}`);
      return [stats.body as unknown, game.body as unknown];
    };
    const before = await bodiesOf();
    const scheduled = clock.whenScheduled();
    pair.bobSocket.close();
    await scheduled;

    await clock.advance(graceMs - 1);
    pair.adaSocket.send('game:join', { gameId: pair.gameId });
    await pair.adaSocket.next('game:state');
    expect(pair.adaSocket.received('game:opponent-left')).toHaveLength(0);

    await clock.advance(1);
    await pair.adaSocket.next('game:opponent-left');

    expect(await bodiesOf()).toEqual(before);
    pair.adaSocket.close();
  });

  it('does not abandon a finished game', async () => {
    const pair = await startPair(app, url);
    await playCells(pair, [0, 3, 1, 4, 2]);
    const scheduled = clock.whenScheduled();
    pair.bobSocket.close();
    await scheduled;
    await clock.advance(graceMs + 1);

    expect(await statusOf(pair.gameId, pair.ada.token)).toBe('finished');
    pair.adaSocket.close();
  });
});
