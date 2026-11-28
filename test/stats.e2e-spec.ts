import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import request from 'supertest';
import type { Repository } from 'typeorm';
import { Clock } from '../src/application/clock';
import { GamesService } from '../src/application/games.service';
import { GameEntity } from '../src/persistence/game.entity';
import { createTestApp } from './test-app';

interface Player {
  id: string;
  name: string;
}

interface GameSummary {
  id: string;
  xName: string;
  oName: string | null;
  status: string;
  result: string | null;
  winnerName: string | null;
  finishedAt: string;
}

const START = new Date('2026-01-01T00:00:00.000Z').getTime();
const SECOND = 1000;

function steppingClock(): Clock {
  const clock = new Clock();
  let calls = 0;
  clock.now = () => new Date(START + SECOND * calls++);
  return clock;
}

// Moves are [cell] in turn order, X first.
const X_WINS = [0, 3, 1, 4, 2];
const O_WINS = [0, 3, 1, 4, 8, 5];
const DRAW = [0, 1, 2, 4, 3, 5, 7, 6, 8];

describe('stats', () => {
  let app: INestApplication;
  let server: Server;
  let games: GamesService;

  const makePlayer = async (name: string): Promise<Player> =>
    (await request(server).post('/players').send({ name })).body as Player;

  const seat = async (x: Player, o: Player): Promise<string> => {
    const game = await games.create(x);
    await games.join(game.id, o);
    return game.id;
  };

  const play = async (
    x: Player,
    o: Player,
    cells: number[],
  ): Promise<string> => {
    const id = await seat(x, o);
    for (const [index, cell] of cells.entries()) {
      await games.move(id, (index % 2 === 0 ? x : o).id, cell);
    }
    return id;
  };

  beforeEach(async () => {
    app = await createTestApp({ clock: steppingClock() });
    server = app.getHttpServer() as Server;
    games = app.get(GamesService);
  });

  afterEach(async () => {
    await app.close();
  });

  describe('with a mix of games', () => {
    let xia: Player;
    let bea: Player;
    let abe: Player;

    beforeEach(async () => {
      xia = await makePlayer('xia');
      bea = await makePlayer('bea');
      abe = await makePlayer('abe');
      await makePlayer('cam');
      await play(xia, bea, X_WINS);
      await play(bea, xia, DRAW);
      await play(abe, bea, O_WINS);
      await play(abe, bea, [0]);
      await games.create(xia);
      const abandoned = await seat(xia, abe);
      await app
        .get<Repository<GameEntity>>(getRepositoryToken(GameEntity))
        .update(
          { id: abandoned },
          { status: 'abandoned', finishedAt: new Date(START + 3600 * SECOND) },
        );
    });

    it('counts finished games only, for every player, with no token', async () => {
      const response = await request(server).get('/stats/players').expect(200);

      expect(response.body).toEqual([
        { id: bea.id, name: 'bea', played: 3, wins: 1, losses: 1, draws: 1 },
        { id: xia.id, name: 'xia', played: 2, wins: 1, losses: 0, draws: 1 },
        { id: abe.id, name: 'abe', played: 1, wins: 0, losses: 1, draws: 0 },
        expect.objectContaining({ name: 'cam', played: 0, wins: 0 }),
      ]);
    });

    it('lists finished and abandoned games newest first', async () => {
      const response = await request(server).get('/stats/games').expect(200);
      const list = response.body as GameSummary[];

      expect(list.map((game) => game.status)).toEqual([
        'abandoned',
        'finished',
        'finished',
        'finished',
      ]);
      expect(list[0]).toMatchObject({
        xName: 'xia',
        oName: 'abe',
        result: null,
        winnerName: null,
        finishedAt: new Date(START + 3600 * SECOND).toISOString(),
      });
      expect(list[1]).toMatchObject({
        xName: 'abe',
        oName: 'bea',
        result: 'win',
        winnerName: 'bea',
      });
      expect(list[2]).toMatchObject({ result: 'draw', winnerName: null });
      expect(list[3]).toMatchObject({
        winnerName: 'xia',
        finishedAt: new Date(START + 5 * SECOND).toISOString(),
      });
    });
  });

  describe('with many games', () => {
    beforeEach(async () => {
      const xia = await makePlayer('xia');
      const bea = await makePlayer('bea');
      for (let count = 0; count < 21; count += 1) {
        await play(xia, bea, X_WINS);
      }
    });

    it('limits the list to 20 by default', async () => {
      const response = await request(server).get('/stats/games').expect(200);

      expect(response.body).toHaveLength(20);
    });

    it('accepts limits from 1 to 100', async () => {
      const one = await request(server).get('/stats/games?limit=1').expect(200);
      const hundred = await request(server)
        .get('/stats/games?limit=100')
        .expect(200);

      expect(one.body).toHaveLength(1);
      expect(hundred.body).toHaveLength(21);
    });

    it.each(['0', '101', '1.5', 'abc'])(
      'answers 400 for limit=%s',
      async (limit) => {
        await request(server).get(`/stats/games?limit=${limit}`).expect(400);
      },
    );
  });
});
