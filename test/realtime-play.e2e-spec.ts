import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { readSettings } from '../src/configuration/settings';
import {
  createGame,
  createPlayer,
  playCells,
  serverOf,
  startPair,
  type Pair,
} from './game-setup';
import { connect, listen, type TestSocket } from './socket-client';
import { createTestApp } from './test-app';

const X_WINS = [0, 3, 1, 4, 2];
const DRAW = [0, 1, 2, 4, 3, 5, 7, 6, 8];

interface PlayerStats {
  id: string;
  wins: number;
  losses: number;
  draws: number;
}

describe('realtime play', () => {
  let app: INestApplication;
  let url: string;
  let sockets: TestSocket[];
  let pair: Pair;

  const stats = async (id: string): Promise<PlayerStats | undefined> => {
    const response = await request(serverOf(app)).get('/stats/players');
    return (response.body as PlayerStats[]).find((entry) => entry.id === id);
  };

  beforeAll(async () => {
    app = await createTestApp();
    url = await listen(app);
  });

  beforeEach(async () => {
    pair = await startPair(app, url);
    sockets = [pair.adaSocket, pair.bobSocket];
  });

  afterEach(() => {
    sockets.forEach((socket) => {
      socket.close();
    });
  });

  afterAll(async () => {
    await app.close();
  });

  describe('connection', () => {
    it('refuses a connection without a token', async () => {
      await expect(connect(url)).rejects.toThrow('Unauthorized');
    });

    it('refuses a connection with an unknown token', async () => {
      await expect(connect(url, 'nope')).rejects.toThrow('Unauthorized');
    });

    it('serves HTTP and sockets on the same port', async () => {
      const response = await request(url).get('/health');

      expect(response.status).toBe(200);
      expect(pair.adaSocket.socket.connected).toBe(true);
    });

    it('allows the web origin through CORS and no other', async () => {
      const origin = readSettings(process.env).webOrigin;
      const handshake = (from: string) =>
        request(url)
          .get('/socket.io/?EIO=4&transport=polling')
          .set('Origin', from);

      expect((await handshake(origin)).headers).toMatchObject({
        'access-control-allow-origin': origin,
      });
      expect(
        (await handshake('http://evil.example')).headers,
      ).not.toHaveProperty('access-control-allow-origin');
    });
  });

  describe('state', () => {
    it('sends the public state to both players after a join', async () => {
      const gameId = await createGame(app, pair.ada);
      pair.adaSocket.send('game:join', { gameId });

      expect(await pair.adaSocket.next('game:state')).toMatchObject({
        id: gameId,
        status: 'waiting',
      });
    });

    it('sends every move to both players', async () => {
      pair.adaSocket.send('game:move', { gameId: pair.gameId, cell: 4 });

      const [forAda, forBob] = await Promise.all([
        pair.adaSocket.next('game:state'),
        pair.bobSocket.next('game:state'),
      ]);

      expect(forAda).toEqual(forBob);
      expect((forAda as { board: unknown[] }).board[4]).toBe('X');
    });
  });

  describe('invalid requests', () => {
    const errorFor = async (
      sender: 'adaSocket' | 'bobSocket',
      event: string,
      payload: unknown,
    ): Promise<unknown> => {
      pair[sender].send(event, payload);
      return pair[sender].next('game:error');
    };

    it('refuses a move out of turn, to the sender only', async () => {
      const error = await errorFor('bobSocket', 'game:move', {
        gameId: pair.gameId,
        cell: 0,
      });

      expect(error).toMatchObject({ code: 'not-your-turn' });
      await playCells(pair, [4]);
      expect(pair.adaSocket.received('game:error')).toEqual([]);
    });

    it('refuses a taken cell, to the sender only', async () => {
      await playCells(pair, [4, 0]);
      const error = await errorFor('adaSocket', 'game:move', {
        gameId: pair.gameId,
        cell: 4,
      });

      expect(error).toMatchObject({ code: 'cell-taken' });
      await playCells(pair, [8]);
      expect(pair.bobSocket.received('game:error')).toEqual([]);
    });

    it('refuses a cell outside the board', async () => {
      const error = await errorFor('adaSocket', 'game:move', {
        gameId: pair.gameId,
        cell: 9,
      });

      expect(error).toMatchObject({ code: 'invalid-cell' });
    });

    it('refuses a move on a waiting game', async () => {
      const gameId = await createGame(app, pair.ada);
      const error = await errorFor('adaSocket', 'game:move', {
        gameId,
        cell: 0,
      });

      expect(error).toMatchObject({ code: 'not-active' });
    });

    it('refuses a player who is not seated in the game', async () => {
      const eve = await createPlayer(app, 'Eve');
      const eveSocket = await connect(url, eve.token);
      sockets.push(eveSocket);
      eveSocket.send('game:join', { gameId: pair.gameId });
      const joinError = await eveSocket.next('game:error');
      eveSocket.send('game:move', { gameId: pair.gameId, cell: 0 });
      const moveError = await eveSocket.next('game:error');

      expect(joinError).toMatchObject({ code: 'not-player' });
      expect(moveError).toMatchObject({ code: 'not-player' });
      await playCells(pair, [0]);
      expect(eveSocket.received('game:state')).toEqual([]);
    });

    it('refuses an unknown game', async () => {
      const error = await errorFor('adaSocket', 'game:join', {
        gameId: 'unknown',
      });

      expect(error).toMatchObject({ code: 'not-found' });
    });

    it('refuses a malformed payload', async () => {
      const error = await errorFor('adaSocket', 'game:move', {
        gameId: pair.gameId,
        cell: 'four',
      });

      expect(error).toMatchObject({ code: 'invalid-request' });
    });
  });

  describe('the end of a game', () => {
    it('ends a win for both players and counts it in the stats', async () => {
      await playCells(pair, X_WINS);

      const [forAda, forBob] = await Promise.all([
        pair.adaSocket.next('game:over'),
        pair.bobSocket.next('game:over'),
      ]);

      expect(forAda).toEqual({ result: 'win', winnerId: pair.ada.id });
      expect(forBob).toEqual(forAda);
      expect(await stats(pair.ada.id)).toMatchObject({ wins: 1, losses: 0 });
      expect(await stats(pair.bob.id)).toMatchObject({ wins: 0, losses: 1 });
    });

    it('ends a draw for both players and counts it in the stats', async () => {
      await playCells(pair, DRAW);

      const [forAda, forBob] = await Promise.all([
        pair.adaSocket.next('game:over'),
        pair.bobSocket.next('game:over'),
      ]);

      expect(forAda).toEqual({ result: 'draw', winnerId: null });
      expect(forBob).toEqual(forAda);
      expect(await stats(pair.ada.id)).toMatchObject({ draws: 1 });
      expect(await stats(pair.bob.id)).toMatchObject({ draws: 1 });
    });

    it('refuses a move after the game is over', async () => {
      await playCells(pair, X_WINS);
      pair.bobSocket.send('game:move', { gameId: pair.gameId, cell: 8 });

      expect(await pair.bobSocket.next('game:error')).toMatchObject({
        code: 'not-active',
      });
    });
  });
});
