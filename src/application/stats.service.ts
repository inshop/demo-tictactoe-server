import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import type { Mark } from '../domain/board';
import type { GameResult, GameStatus } from '../domain/game-state';
import { GameEntity } from '../persistence/game.entity';
import { PlayerEntity } from '../persistence/player.entity';

const WITH_PLAYERS = { xPlayer: true, oPlayer: true };

interface PlayerStats {
  id: string;
  name: string;
  played: number;
  wins: number;
  losses: number;
  draws: number;
}

interface GameSummary {
  id: string;
  xName: string;
  oName: string | null;
  status: GameStatus;
  result: GameResult;
  winnerName: string | null;
  finishedAt: string | null;
}

@Injectable()
export class StatsService {
  constructor(
    @InjectRepository(PlayerEntity)
    private readonly playerRepository: Repository<PlayerEntity>,
    @InjectRepository(GameEntity)
    private readonly gameRepository: Repository<GameEntity>,
  ) {}

  async players(): Promise<PlayerStats[]> {
    const [players, finished] = await Promise.all([
      this.playerRepository.find(),
      this.gameRepository.find({
        where: { status: 'finished' },
        relations: WITH_PLAYERS,
      }),
    ]);
    const stats = new Map<string, PlayerStats>(
      players.map((player) => [
        player.id,
        {
          id: player.id,
          name: player.name,
          played: 0,
          wins: 0,
          losses: 0,
          draws: 0,
        },
      ]),
    );
    for (const game of finished) {
      this.count(stats.get(game.xPlayer.id), game, 'X');
      this.count(game.oPlayer && stats.get(game.oPlayer.id), game, 'O');
    }
    return [...stats.values()].sort(
      (a, b) => b.wins - a.wins || a.name.localeCompare(b.name),
    );
  }

  async games(limit: number): Promise<GameSummary[]> {
    const games = await this.gameRepository.find({
      where: { status: In(['finished', 'abandoned']) },
      relations: WITH_PLAYERS,
      order: { finishedAt: 'DESC' },
      take: limit,
    });
    return games.map((game) => ({
      id: game.id,
      xName: game.xPlayer.name,
      oName: game.oPlayer?.name ?? null,
      status: game.status,
      result: game.result,
      winnerName: this.winnerName(game),
      finishedAt: game.finishedAt?.toISOString() ?? null,
    }));
  }

  private winnerName(game: GameEntity): string | null {
    if (game.winner === 'X') {
      return game.xPlayer.name;
    }
    if (game.winner === 'O') {
      return game.oPlayer?.name ?? null;
    }
    return null;
  }

  private count(
    stats: PlayerStats | null | undefined,
    game: GameEntity,
    mark: Mark,
  ): void {
    if (!stats) {
      return;
    }
    stats.played += 1;
    if (game.result === 'draw') {
      stats.draws += 1;
    } else if (game.winner === mark) {
      stats.wins += 1;
    } else {
      stats.losses += 1;
    }
  }
}
