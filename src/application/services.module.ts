import { Module } from '@nestjs/common';
import { DatabaseModule } from '../persistence/database.module';
import { Clock } from './clock';
import { GamesService } from './games.service';
import { PlayersService } from './players.service';
import { StatsService } from './stats.service';

@Module({
  imports: [DatabaseModule],
  providers: [Clock, PlayersService, GamesService, StatsService],
  exports: [Clock, PlayersService, GamesService, StatsService],
})
export class ServicesModule {}
