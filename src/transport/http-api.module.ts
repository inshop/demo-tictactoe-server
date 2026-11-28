import { Module, ValidationPipe } from '@nestjs/common';
import { APP_PIPE } from '@nestjs/core';
import { ServicesModule } from '../application/services.module';
import { GamesController } from './games.controller';
import { HealthController } from './health.controller';
import { PlayersController } from './players.controller';

@Module({
  imports: [ServicesModule],
  controllers: [HealthController, PlayersController, GamesController],
  providers: [
    {
      provide: APP_PIPE,
      useValue: new ValidationPipe({ whitelist: true, transform: true }),
    },
  ],
})
export class HttpApiModule {}
