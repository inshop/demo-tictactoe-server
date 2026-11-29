import type { Server } from 'node:http';
import {
  ConflictException,
  ForbiddenException,
  type INestApplication,
} from '@nestjs/common';
import request from 'supertest';
import { Clock } from '../src/application/clock';
import { GamesService } from '../src/application/games.service';
import { createTestApp } from './test-app';

interface Player {
  id: string;
  token: string;
}

interface Game {
  id: string;
  x: { id: string; name: string };
  o: { id: string; name: string } | null;
  board: (string | null)[];
  nextTurn: string;
  status: string;
  result: string | null;
  winner: string | null;
}

const FINISHED_AT = new Date('2026-01-02T03:04:05.000Z');

const clock = new Clock();
clock.now = () => FINISHED_AT;

describe('games', () => {
  let app: INestApplication;
  let server: Server;
  let ada: Player;
  let bob: Player;
  let eve: Player;

  const makePlayer = async (name: string): Promise<Player> => {
    const response = await request(server).post('/players').send({ name });
    return response.body as Player;
  };
  const auth = (player: Player): [string, string] => [
    'Authorization',
    `Bearer ${player.token}`,
  ];
  const createGame = async (player: Player): Promise<Game> =>
    (
      await request(server)
        .post('/games')
        .set(...auth(player))
    ).body as Game;
  const activeGame = async (): Promise<Game> => {
    const game = await createGame(ada);
    await request(server)
      .post(`/games/${game.id}/join`)
      .set(...auth(bob));
    return game;
  };
  const read = async (id: string): Promise<Game> =>
    (
      await request(server)
        .get(`/games/${id}`)
        .set(...auth(ada))
    ).body as Game;
  const play = async (game: Game, moves: [Player, number][]): Promise<void> => {
    for (const [player, cell] of moves) {
      await app.get(GamesService).move(game.id, player.id, cell);
    }
  };

  beforeAll(async () => {
    app = await createTestApp({ clock });
    server = app.getHttpServer() as Server;
    ada = await makePlayer('Ada');
    bob = await makePlayer('Bob');
    eve = await makePlayer('Eve');
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a waiting game with the caller as x', async () => {
    const response = await request(server)
      .post('/games')
      .set(...auth(ada));
    const game = response.body as Game;

    expect(response.status).toBe(201);
    expect(game).toMatchObject({
      x: { id: ada.id, name: 'Ada' },
      o: null,
      board: Array<null>(9).fill(null),
      nextTurn: 'X',
      status: 'waiting',
      result: null,
      winner: null,
    });
  });

  it('joins a waiting game as o and makes it active', async () => {
    const created = await createGame(ada);
    const response = await request(server)
      .post(`/games/${created.id}/join`)
      .set(...auth(bob));
    const game = response.body as Game;

    expect(response.status).toBe(200);
    expect(game.o).toEqual({ id: bob.id, name: 'Bob' });
    expect(game.status).toBe('active');
  });

  it('returns the state unchanged to the creator joining', async () => {
    const created = await createGame(ada);
    const response = await request(server)
      .post(`/games/${created.id}/join`)
      .set(...auth(ada));

    expect(response.status).toBe(200);
    expect(response.body).toEqual(created);
  });

  it('answers 409 when joining a game that is not waiting', async () => {
    const game = await activeGame();
    const response = await request(server)
      .post(`/games/${game.id}/join`)
      .set(...auth(eve));

    expect(response.status).toBe(409);
  });

  it('answers 404 when joining an unknown game', async () => {
    const response = await request(server)
      .post('/games/unknown/join')
      .set(...auth(bob));

    expect(response.status).toBe(404);
  });

  it('reads the public state without any token', async () => {
    const created = await createGame(ada);
    const response = await request(server)
      .get(`/games/${created.id}`)
      .set(...auth(bob));

    expect(response.status).toBe(200);
    expect(response.body).toEqual(created);
    expect(JSON.stringify(response.body)).not.toMatch(/token/i);
  });

  it('answers 404 when reading an unknown game', async () => {
    const response = await request(server)
      .get('/games/unknown')
      .set(...auth(ada));

    expect(response.status).toBe(404);
  });

  describe('authentication', () => {
    const routes: [string, string][] = [
      ['post', '/games'],
      ['post', '/games/some-id/join'],
      ['get', '/games/some-id'],
    ];
    const headers: [string, Record<string, string>][] = [
      ['a missing header', {}],
      ['a non-Bearer header', { Authorization: 'Basic abc' }],
      ['an unknown token', { Authorization: 'Bearer nope' }],
    ];

    it.each(
      routes.flatMap(([method, path]) =>
        headers.map(
          ([label, header]) => [method, path, label, header] as const,
        ),
      ),
    )('answers 401 on %s %s with %s', async (method, path, _label, header) => {
      const response = await request(server)
        [method as 'get' | 'post'](path)
        .set(header);

      expect(response.status).toBe(401);
    });
  });

  describe('moves', () => {
    it('finishes a game with a win and the clock time', async () => {
      const game = await activeGame();
      await play(game, [
        [ada, 0],
        [bob, 3],
        [ada, 1],
        [bob, 4],
        [ada, 2],
      ]);

      expect(await read(game.id)).toMatchObject({
        status: 'finished',
        result: 'win',
        winner: 'X',
      });
    });

    it('stores the finish time from the clock', async () => {
      const game = await activeGame();
      await play(game, [
        [ada, 0],
        [bob, 3],
        [ada, 1],
        [bob, 4],
        [ada, 2],
      ]);

      const stored = await app.get(GamesService).get(game.id);

      expect(stored.finishedAt).toEqual(FINISHED_AT);
    });

    it('finishes a full board as a draw', async () => {
      const game = await activeGame();
      await play(game, [
        [ada, 0],
        [bob, 1],
        [ada, 2],
        [bob, 4],
        [ada, 3],
        [bob, 5],
        [ada, 7],
        [bob, 6],
        [ada, 8],
      ]);

      expect(await read(game.id)).toMatchObject({
        status: 'finished',
        result: 'draw',
        winner: null,
      });
    });

    it('rejects a move out of turn and on a taken cell', async () => {
      const game = await activeGame();
      const games = app.get(GamesService);

      await expect(games.move(game.id, bob.id, 0)).rejects.toBeInstanceOf(
        ConflictException,
      );
      await games.move(game.id, ada.id, 0);
      await expect(games.move(game.id, bob.id, 0)).rejects.toBeInstanceOf(
        ConflictException,
      );
    });

    it('rejects a caller who is not seated', async () => {
      const game = await activeGame();

      await expect(
        app.get(GamesService).move(game.id, eve.id, 0),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });

  describe('abandoning', () => {
    it('abandons an active game with the clock time and closes it to joins', async () => {
      const game = await activeGame();

      const abandoned = await app.get(GamesService).abandon(game.id);

      expect(abandoned).toMatchObject({
        status: 'abandoned',
        finishedAt: FINISHED_AT,
      });
      const join = await request(server)
        .post(`/games/${game.id}/join`)
        .set(...auth(eve));
      expect(join.status).toBe(409);
    });

    it('abandons a waiting game so nobody can join it', async () => {
      const game = await createGame(ada);

      await app.get(GamesService).abandon(game.id);

      const join = await request(server)
        .post(`/games/${game.id}/join`)
        .set(...auth(bob));
      expect(join.status).toBe(409);
    });

    it('leaves a finished game finished', async () => {
      const game = await activeGame();
      await play(game, [
        [ada, 0],
        [bob, 3],
        [ada, 1],
        [bob, 4],
        [ada, 2],
      ]);

      expect(await app.get(GamesService).abandon(game.id)).toBeNull();
      expect((await read(game.id)).status).toBe('finished');
    });
  });

  describe('seats', () => {
    it('lets a seated player through and refuses a stranger', async () => {
      const game = await activeGame();
      const games = app.get(GamesService);

      await expect(games.getSeated(game.id, bob.id)).resolves.toMatchObject({
        id: game.id,
      });
      await expect(games.getSeated(game.id, eve.id)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });
  });

  describe('rematch', () => {
    const finishedGame = async (): Promise<Game> => {
      const game = await activeGame();
      await play(game, [
        [ada, 0],
        [bob, 3],
        [ada, 1],
        [bob, 4],
        [ada, 2],
      ]);
      return game;
    };

    it('offers on the first request and swaps the seats on the second', async () => {
      const game = await finishedGame();
      const games = app.get(GamesService);

      expect(await games.requestRematch(game.id, ada.id)).toEqual({
        offered: true,
      });
      const second = await games.requestRematch(game.id, bob.id);

      expect(second).toMatchObject({
        game: {
          status: 'active',
          xPlayer: { id: bob.id },
          oPlayer: { id: ada.id },
        },
      });
    });

    it('keeps offering when the same player asks twice', async () => {
      const game = await finishedGame();
      const games = app.get(GamesService);

      await games.requestRematch(game.id, ada.id);

      expect(await games.requestRematch(game.id, ada.id)).toEqual({
        offered: true,
      });
    });

    it('refuses a game that is active or abandoned', async () => {
      const active = await activeGame();
      const abandoned = await activeGame();
      const games = app.get(GamesService);
      await games.abandon(abandoned.id);

      await expect(
        games.requestRematch(active.id, ada.id),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        games.requestRematch(abandoned.id, ada.id),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('refuses a stranger', async () => {
      const game = await finishedGame();

      await expect(
        app.get(GamesService).requestRematch(game.id, eve.id),
      ).rejects.toBeInstanceOf(ForbiddenException);
    });
  });
});
