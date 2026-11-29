import type { DefaultEventsMap, Socket } from 'socket.io';
import type { Player, PlayersService } from '../../application/players.service';

export interface SocketData {
  player: Player;
  gameIds: Set<string>;
}

export type GameSocket = Socket<
  DefaultEventsMap,
  DefaultEventsMap,
  DefaultEventsMap,
  SocketData
>;

type Next = (error?: Error) => void;

async function authenticate(
  socket: GameSocket,
  players: PlayersService,
): Promise<void> {
  const { token } = socket.handshake.auth as { token?: unknown };
  const player =
    typeof token === 'string' && token
      ? await players.findByToken(token)
      : null;
  if (!player) {
    throw new Error('Unauthorized');
  }
  socket.data = { player, gameIds: new Set() };
}

export function authenticateSocket(
  players: PlayersService,
): (socket: GameSocket, next: Next) => void {
  return (socket, next) => {
    authenticate(socket, players).then(
      () => {
        next();
      },
      () => {
        next(new Error('Unauthorized'));
      },
    );
  };
}
