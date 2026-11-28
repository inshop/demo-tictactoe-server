import {
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { toPublicGame, type PublicGame } from '../application/game-view';
import { GamesService } from '../application/games.service';
import type { PlayerEntity } from '../persistence/player.entity';
import { BearerTokenGuard, CurrentPlayer } from './bearer-token.guard';

@Controller('games')
@UseGuards(BearerTokenGuard)
export class GamesController {
  constructor(private readonly games: GamesService) {}

  @Post()
  async create(@CurrentPlayer() player: PlayerEntity): Promise<PublicGame> {
    return toPublicGame(await this.games.create(player));
  }

  @Post(':id/join')
  @HttpCode(200)
  async join(
    @Param('id') id: string,
    @CurrentPlayer() player: PlayerEntity,
  ): Promise<PublicGame> {
    return toPublicGame(await this.games.join(id, player));
  }

  @Get(':id')
  async get(@Param('id') id: string): Promise<PublicGame> {
    return toPublicGame(await this.games.get(id));
  }
}
