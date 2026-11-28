import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { Mark } from '../domain/board';
import { createBoard } from '../domain/board';
import { applyMove } from '../domain/move';
import { GameEntity } from '../persistence/game.entity';
import type { PlayerEntity } from '../persistence/player.entity';
import { Clock } from './clock';

const WITH_PLAYERS = { xPlayer: true, oPlayer: true };

@Injectable()
export class GamesService {
  constructor(
    @InjectRepository(GameEntity)
    private readonly games: Repository<GameEntity>,
    private readonly clock: Clock,
  ) {}

  async create(player: PlayerEntity): Promise<GameEntity> {
    const game = await this.games.save(
      this.games.create({
        xPlayer: player,
        oPlayer: null,
        status: 'waiting',
        board: createBoard(),
        nextTurn: 'X',
        result: null,
        winner: null,
        createdAt: this.clock.now(),
        finishedAt: null,
      }),
    );
    return this.get(game.id);
  }

  async get(id: string): Promise<GameEntity> {
    const game = await this.games.findOne({
      where: { id },
      relations: WITH_PLAYERS,
    });
    if (!game) {
      throw new NotFoundException('Game not found');
    }
    return game;
  }

  async join(id: string, player: PlayerEntity): Promise<GameEntity> {
    const game = await this.get(id);
    if (game.xPlayer.id === player.id) {
      return game;
    }
    const seated = await this.games.update(
      { id, status: 'waiting' },
      { oPlayer: player, status: 'active' },
    );
    if (!seated.affected) {
      throw new ConflictException('Game is not waiting');
    }
    return this.get(id);
  }

  async move(id: string, playerId: string, cell: number): Promise<GameEntity> {
    const game = await this.get(id);
    const mark = this.markOf(game, playerId);
    const outcome = applyMove(game, mark, cell);
    if (!outcome.ok) {
      throw new ConflictException(outcome.reason);
    }
    return this.games.save(
      Object.assign(game, {
        board: outcome.board,
        nextTurn: outcome.nextTurn,
        status: outcome.status,
        result: outcome.result,
        winner: outcome.winner,
        finishedAt:
          outcome.status === 'finished' ? this.clock.now() : game.finishedAt,
      }),
    );
  }

  private markOf(game: GameEntity, playerId: string): Mark {
    if (game.xPlayer.id === playerId) {
      return 'X';
    }
    if (game.oPlayer?.id === playerId) {
      return 'O';
    }
    throw new ForbiddenException('Not a player of this game');
  }
}
