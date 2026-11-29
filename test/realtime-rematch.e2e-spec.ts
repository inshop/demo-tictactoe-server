import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { GamesService } from '../src/application/games.service';
import { playCells, serverOf, startPair, type Pair } from './game-setup';
import { listen } from './socket-client';
import { createTestApp } from './test-app';

const X_WINS = [0, 3, 1, 4, 2];

describe('realtime rematch', () => {
  let app: INestApplication;
  let pair: Pair;

  beforeEach(async () => {
    app = await createTestApp();
    pair = await startPair(app, await listen(app));
  });

  afterEach(async () => {
    pair.adaSocket.close();
    pair.bobSocket.close();
    await app.close();
  });

  it('starts a game with the seats swapped when both ask', async () => {
    await playCells(pair, X_WINS);

    pair.adaSocket.send('game:rematch', { gameId: pair.gameId });
    await pair.bobSocket.next('game:rematch-offered');
    expect(pair.adaSocket.received('game:rematch-offered')).toEqual([]);

    pair.bobSocket.send('game:rematch', { gameId: pair.gameId });
    const [forAda, forBob] = await Promise.all([
      pair.adaSocket.next('game:rematch-started'),
      pair.bobSocket.next('game:rematch-started'),
    ]);
    const { gameId } = forAda as { gameId: string };

    expect(forBob).toEqual(forAda);
    expect(gameId).not.toBe(pair.gameId);
    const response = await request(serverOf(app))
      .get(`/games/${gameId}`)
      .set('Authorization', `Bearer ${pair.ada.token}`);
    expect(response.body).toMatchObject({
      x: { id: pair.bob.id },
      o: { id: pair.ada.id },
      status: 'active',
    });
  });

  it('refuses a rematch of a game that is not finished', async () => {
    pair.adaSocket.send('game:rematch', { gameId: pair.gameId });

    expect(await pair.adaSocket.next('game:error')).toMatchObject({
      code: 'not-finished',
    });
  });

  it('refuses a rematch of an abandoned game', async () => {
    await app.get(GamesService).abandon(pair.gameId);
    pair.bobSocket.send('game:rematch', { gameId: pair.gameId });

    expect(await pair.bobSocket.next('game:error')).toMatchObject({
      code: 'not-finished',
    });
    expect(pair.adaSocket.received('game:error')).toEqual([]);
  });
});
