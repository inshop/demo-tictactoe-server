import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { PlayerEntity } from '../persistence/player.entity';
import { Clock } from './clock';
import { createToken, hashToken } from './token';

export type Player = Pick<PlayerEntity, 'id' | 'name'>;

@Injectable()
export class PlayersService {
  constructor(
    @InjectRepository(PlayerEntity)
    private readonly players: Repository<PlayerEntity>,
    private readonly clock: Clock,
  ) {}

  async create(name: string): Promise<{ player: PlayerEntity; token: string }> {
    const token = createToken();
    const player = await this.players.save(
      this.players.create({
        name,
        tokenHash: hashToken(token),
        createdAt: this.clock.now(),
      }),
    );
    return { player, token };
  }

  findByToken(token: string): Promise<PlayerEntity | null> {
    return this.players.findOneBy({ tokenHash: hashToken(token) });
  }
}
