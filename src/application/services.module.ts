import { Module } from '@nestjs/common';
import { DatabaseModule } from '../persistence/database.module';
import { Clock } from './clock';
import { GamesService } from './games.service';
import { PlayersService } from './players.service';

@Module({
  imports: [DatabaseModule],
  providers: [Clock, PlayersService, GamesService],
  exports: [Clock, PlayersService, GamesService],
})
export class ServicesModule {}
