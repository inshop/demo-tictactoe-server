import { Body, Controller, Post } from '@nestjs/common';
import { toCreatedPlayer } from '../application/player-view';
import { PlayersService } from '../application/players.service';
import { CreatePlayerBody } from './create-player.body';

@Controller('players')
export class PlayersController {
  constructor(private readonly players: PlayersService) {}

  @Post()
  async create(
    @Body() body: CreatePlayerBody,
  ): Promise<{ id: string; name: string; token: string }> {
    const { player, token } = await this.players.create(body.name);
    return toCreatedPlayer(player, token);
  }
}
