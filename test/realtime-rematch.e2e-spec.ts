import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { GamesService } from '../src/application/games.service';
import { readSettings } from '../src/configuration/settings';
import { FakeClock } from './fake-clock';
import { playCells, serverOf, startPair, type Pair } from './game-setup';
import { connect, listen } from './socket-client';
import { createTestApp } from './test-app';

const X_WINS = [0, 3, 1, 4, 2];

describe('realtime rematch', () => {
  let app: INestApplication;
  let clock: FakeClock;
  let url: string;
  let graceMs: number;
  let pair: Pair;

  beforeEach(async () => {
    clock = new FakeClock();
    app = await createTestApp({ clock });
    url = await listen(app);
    graceMs = readSettings(process.env).leaveGraceMs;
    pair = await startPair(app, url);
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

  const gameCount = async (): Promise<number> => {
    const response = await request(serverOf(app)).get('/stats/games');
    return (response.body as unknown[]).length;
  };
  const bobLeaves = async (): Promise<void> => {
    const scheduled = clock.whenScheduled();
    pair.bobSocket.close();
    await scheduled;
  };
  const graceRunsOut = async (): Promise<void> => {
    await clock.advance(graceMs);
    await pair.adaSocket.next('game:opponent-left');
  };

  it('refuses a rematch after the opponent left', async () => {
    await playCells(pair, X_WINS);
    await bobLeaves();
    await graceRunsOut();
    const before = await gameCount();

    pair.adaSocket.send('game:rematch', { gameId: pair.gameId });

    expect(await pair.adaSocket.next('game:error')).toMatchObject({
      code: 'opponent-left',
    });
    expect(await gameCount()).toBe(before);
    expect(pair.adaSocket.received('game:rematch-started')).toEqual([]);
  });

  it('drops the pending offer of the player who left', async () => {
    await playCells(pair, X_WINS);
    pair.bobSocket.send('game:rematch', { gameId: pair.gameId });
    await pair.adaSocket.next('game:rematch-offered');
    await bobLeaves();
    await graceRunsOut();
    const before = await gameCount();

    pair.adaSocket.send('game:rematch', { gameId: pair.gameId });

    expect(await pair.adaSocket.next('game:error')).toMatchObject({
      code: 'opponent-left',
    });
    expect(await gameCount()).toBe(before);
  });

  it('keeps the rematch after a quick reconnect', async () => {
    await playCells(pair, X_WINS);
    await bobLeaves();
    const bobAgain = await connect(url, pair.bob.token);
    bobAgain.send('game:join', { gameId: pair.gameId });
    await Promise.all([
      bobAgain.next('game:state'),
      pair.adaSocket.next('game:state'),
    ]);
    await clock.advance(graceMs + 1);

    pair.adaSocket.send('game:rematch', { gameId: pair.gameId });
    await bobAgain.next('game:rematch-offered');
    bobAgain.send('game:rematch', { gameId: pair.gameId });
    const [forAda, forBob] = await Promise.all([
      pair.adaSocket.next('game:rematch-started'),
      bobAgain.next('game:rematch-started'),
    ]);

    expect(forBob).toEqual(forAda);
    expect(pair.adaSocket.received('game:opponent-left')).toHaveLength(0);
    bobAgain.close();
  });

  it('sends no notice for the finished game after a reconnect into the rematch game', async () => {
    await playCells(pair, X_WINS);
    pair.adaSocket.send('game:rematch', { gameId: pair.gameId });
    await pair.bobSocket.next('game:rematch-offered');
    pair.bobSocket.send('game:rematch', { gameId: pair.gameId });
    const started = await pair.adaSocket.next('game:rematch-started');
    const { gameId } = started as { gameId: string };
    pair.adaSocket.send('game:join', { gameId });
    await pair.adaSocket.next('game:state');
    pair.bobSocket.send('game:join', { gameId });
    await Promise.all([
      pair.adaSocket.next('game:state'),
      pair.bobSocket.next('game:state'),
    ]);
    await bobLeaves();

    const bobAgain = await connect(url, pair.bob.token);
    bobAgain.send('game:join', { gameId });
    await Promise.all([
      bobAgain.next('game:state'),
      pair.adaSocket.next('game:state'),
    ]);
    await clock.advance(graceMs + 1);
    bobAgain.send('game:move', { gameId, cell: 0 });
    await pair.adaSocket.next('game:state');

    expect(pair.adaSocket.received('game:opponent-left')).toHaveLength(0);
    bobAgain.close();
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
