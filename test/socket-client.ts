import type { AddressInfo } from 'node:net';
import type { INestApplication } from '@nestjs/common';
import { io, type Socket } from 'socket.io-client';

export class TestSocket {
  private readonly log: [string, unknown][] = [];
  private readonly waiting: (() => void)[] = [];
  private readonly taken = new Map<string, number>();

  constructor(readonly socket: Socket) {
    socket.onAny((event: string, payload: unknown) => {
      this.log.push([event, payload]);
      this.waiting.splice(0).forEach((resolve) => {
        resolve();
      });
    });
  }

  received(event: string): unknown[] {
    return this.log.filter(([name]) => name === event).map(([, data]) => data);
  }

  // Resolves with the next payload of the event that no earlier next() took.
  async next(event: string): Promise<unknown> {
    const index = this.taken.get(event) ?? 0;
    this.taken.set(event, index + 1);
    for (;;) {
      const payloads = this.received(event);
      if (index < payloads.length) {
        return payloads[index];
      }
      await new Promise<void>((resolve) => this.waiting.push(resolve));
    }
  }

  send(event: string, payload: unknown): void {
    this.socket.emit(event, payload);
  }

  close(): void {
    this.socket.close();
  }
}

export async function listen(app: INestApplication): Promise<string> {
  await app.listen(0);
  const { port } = (
    app.getHttpServer() as { address(): AddressInfo }
  ).address();
  return `http://127.0.0.1:${String(port)}`;
}

export function connect(url: string, token?: string): Promise<TestSocket> {
  const socket = io(url, {
    auth: token === undefined ? {} : { token },
    transports: ['websocket'],
    reconnection: false,
  });
  return new Promise((resolve, reject) => {
    socket.on('connect', () => {
      resolve(new TestSocket(socket));
    });
    socket.on('connect_error', (error) => {
      socket.close();
      reject(error);
    });
  });
}
