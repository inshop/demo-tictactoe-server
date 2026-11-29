import { Logger, UseFilters, UsePipes, ValidationPipe } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  type OnGatewayDisconnect,
  type OnGatewayInit,
} from '@nestjs/websockets';
import type { Server } from 'socket.io';
import { toPublicGame } from '../../application/game-view';
import { GamesService } from '../../application/games.service';
import { PlayersService } from '../../application/players.service';
import { GameErrorFilter } from './game-error.filter';
import { GameEventBody, MoveEventBody } from './game-events.body';
import { LeaveTimers } from './leave-timers';
import { authenticateSocket, type GameSocket } from './socket-auth';

const roomOf = (gameId: string): string => `game:${gameId}`;

@UseFilters(GameErrorFilter)
@UsePipes(new ValidationPipe({ whitelist: true, transform: true }))
@WebSocketGateway()
export class GameGateway implements OnGatewayInit, OnGatewayDisconnect {
  @WebSocketServer()
  private readonly server!: Server;
  private readonly logger = new Logger(GameGateway.name);

  constructor(
    private readonly games: GamesService,
    private readonly players: PlayersService,
    private readonly leaveTimers: LeaveTimers,
  ) {}

  afterInit(server: Server): void {
    server.use(authenticateSocket(this.players));
  }

  handleDisconnect(client: GameSocket): void {
    const { player, gameIds } = client.data;
    for (const gameId of gameIds) {
      this.leaveTimers.left(gameId, player.id, client.id, () =>
        this.abandon(gameId),
      );
    }
  }

  @SubscribeMessage('game:join')
  async join(
    @ConnectedSocket() client: GameSocket,
    @MessageBody() { gameId }: GameEventBody,
  ): Promise<void> {
    const { player, gameIds } = client.data;
    const game = await this.games.getSeated(gameId, player.id);
    await client.join(roomOf(gameId));
    gameIds.add(gameId);
    this.leaveTimers.joined(gameId, player.id, client.id);
    this.server.to(roomOf(gameId)).emit('game:state', toPublicGame(game));
  }

  @SubscribeMessage('game:move')
  async move(
    @ConnectedSocket() client: GameSocket,
    @MessageBody() { gameId, cell }: MoveEventBody,
  ): Promise<void> {
    const game = await this.games.move(gameId, client.data.player.id, cell);
    const room = this.server.to(roomOf(gameId));
    room.emit('game:state', toPublicGame(game));
    if (game.status === 'finished') {
      const winner = game.winner === 'X' ? game.xPlayer : game.oPlayer;
      room.emit('game:over', {
        result: game.result,
        winnerId: game.result === 'win' ? (winner?.id ?? null) : null,
      });
    }
  }

  @SubscribeMessage('game:rematch')
  async rematch(
    @ConnectedSocket() client: GameSocket,
    @MessageBody() { gameId }: GameEventBody,
  ): Promise<void> {
    const request = await this.games.requestRematch(
      gameId,
      client.data.player.id,
    );
    if ('game' in request) {
      this.server
        .to(roomOf(gameId))
        .emit('game:rematch-started', { gameId: request.game.id });
    } else {
      client.to(roomOf(gameId)).emit('game:rematch-offered');
    }
  }

  private async abandon(gameId: string): Promise<void> {
    try {
      if (await this.games.abandon(gameId)) {
        this.server.to(roomOf(gameId)).emit('game:opponent-left');
      }
    } catch (error) {
      this.logger.error(`Abandoning game ${gameId} failed`, String(error));
    }
  }
}
