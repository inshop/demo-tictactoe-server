import type { Server } from 'node:http';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { connect, type TestSocket } from './socket-client';

export interface TestPlayer {
  id: string;
  token: string;
}

export interface Pair {
  gameId: string;
  ada: TestPlayer;
  bob: TestPlayer;
  adaSocket: TestSocket;
  bobSocket: TestSocket;
}

export function serverOf(app: INestApplication): Server {
  return app.getHttpServer() as Server;
}

export async function createPlayer(
  app: INestApplication,
  name: string,
): Promise<TestPlayer> {
  const response = await request(serverOf(app)).post('/players').send({ name });
  return response.body as TestPlayer;
}

export async function createGame(
  app: INestApplication,
  player: TestPlayer,
): Promise<string> {
  const response = await request(serverOf(app))
    .post('/games')
    .set('Authorization', `Bearer ${player.token}`);
  return (response.body as { id: string }).id;
}

export async function startPair(
  app: INestApplication,
  url: string,
): Promise<Pair> {
  const ada = await createPlayer(app, 'Ada');
  const bob = await createPlayer(app, 'Bob');
  const gameId = await createGame(app, ada);
  await request(serverOf(app))
    .post(`/games/${gameId}/join`)
    .set('Authorization', `Bearer ${bob.token}`);
  const adaSocket = await connect(url, ada.token);
  const bobSocket = await connect(url, bob.token);
  adaSocket.send('game:join', { gameId });
  await adaSocket.next('game:state');
  bobSocket.send('game:join', { gameId });
  await Promise.all([
    adaSocket.next('game:state'),
    bobSocket.next('game:state'),
  ]);
  return { gameId, ada, bob, adaSocket, bobSocket };
}

// Moves are [cell] in turn order, ada first; every move's state reaches both sockets.
export async function playCells(pair: Pair, cells: number[]): Promise<void> {
  for (const [index, cell] of cells.entries()) {
    const mover = index % 2 === 0 ? pair.adaSocket : pair.bobSocket;
    mover.send('game:move', { gameId: pair.gameId, cell });
    await Promise.all([
      pair.adaSocket.next('game:state'),
      pair.bobSocket.next('game:state'),
    ]);
  }
}
