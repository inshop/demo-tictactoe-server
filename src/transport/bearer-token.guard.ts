import {
  createParamDecorator,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { PlayersService } from '../application/players.service';
import type { PlayerEntity } from '../persistence/player.entity';

const BEARER = /^Bearer (\S+)$/;

interface AuthenticatedRequest {
  headers: { authorization?: string };
  player?: PlayerEntity;
}

@Injectable()
export class BearerTokenGuard implements CanActivate {
  constructor(private readonly players: PlayersService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = BEARER.exec(request.headers.authorization ?? '')?.[1];
    const player = token ? await this.players.findByToken(token) : null;
    if (!player) {
      throw new UnauthorizedException();
    }
    request.player = player;
    return true;
  }
}

export const CurrentPlayer = createParamDecorator(
  (_data: unknown, context: ExecutionContext): PlayerEntity | undefined =>
    context.switchToHttp().getRequest<AuthenticatedRequest>().player,
);
