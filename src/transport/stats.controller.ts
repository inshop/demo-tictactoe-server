import { Controller, Get, Query } from '@nestjs/common';
import { StatsService } from '../application/stats.service';
import { StatsGamesQuery } from './stats-games.query';

@Controller('stats')
export class StatsController {
  constructor(private readonly stats: StatsService) {}

  @Get('players')
  players(): ReturnType<StatsService['players']> {
    return this.stats.players();
  }

  @Get('games')
  games(@Query() query: StatsGamesQuery): ReturnType<StatsService['games']> {
    return this.stats.games(query.limit);
  }
}
