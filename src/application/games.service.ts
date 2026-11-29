import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { Mark } from '../domain/board';
import { createBoard } from '../domain/board';
import type { GameStatus } from '../domain/game-state';
import { applyMove } from '../domain/move';
import { GameEntity } from '../persistence/game.entity';
import { Clock } from './clock';
import type { Player } from './players.service';

const WITH_PLAYERS = { xPlayer: true, oPlayer: true };

@Injectable()
export class GamesService {
  private readonly rematchAsked = new Map<string, Set<string>>();
  private readonly departed = new Set<string>();
  private readonly rematched = new Set<string>();

  constructor(
    @InjectRepository(GameEntity)
    private readonly games: Repository<GameEntity>,
    private readonly clock: Clock,
  ) {}

  create(player: Player): Promise<GameEntity> {
    return this.build(player, null);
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

  async join(id: string, player: Player): Promise<GameEntity> {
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

  async getSeated(id: string, playerId: string): Promise<GameEntity> {
    const game = await this.get(id);
    this.markOf(game, playerId);
    return game;
  }

  async abandon(id: string): Promise<GameEntity | null> {
    const abandoned = await this.games.update(
      { id, status: In<GameStatus>(['waiting', 'active']) },
      { status: 'abandoned', finishedAt: this.clock.now() },
    );
    return abandoned.affected ? this.get(id) : null;
  }

  async leave(id: string): Promise<boolean> {
    if (await this.abandon(id)) {
      return true;
    }
    if ((await this.get(id)).status !== 'finished' || this.rematched.has(id)) {
      return false;
    }
    this.departed.add(id);
    this.rematchAsked.delete(id);
    return true;
  }

  async requestRematch(
    id: string,
    playerId: string,
  ): Promise<{ offered: true } | { game: GameEntity }> {
    const finished = await this.getSeated(id, playerId);
    if (finished.status !== 'finished' || !finished.oPlayer) {
      throw new ConflictException('not-finished');
    }
    if (this.departed.has(id)) {
      throw new ConflictException('opponent-left');
    }
    const asked = this.rematchAsked.get(id) ?? new Set<string>();
    asked.add(playerId);
    this.rematchAsked.set(id, asked);
    if (asked.size < 2) {
      return { offered: true };
    }
    this.rematchAsked.delete(id);
    this.rematched.add(id);
    return { game: await this.build(finished.oPlayer, finished.xPlayer) };
  }

  private async build(
    xPlayer: Player,
    oPlayer: Player | null,
  ): Promise<GameEntity> {
    const game = await this.games.save(
      this.games.create({
        xPlayer,
        oPlayer,
        status: oPlayer ? 'active' : 'waiting',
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
