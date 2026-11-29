import {
  BadRequestException,
  Catch,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
  type ArgumentsHost,
} from '@nestjs/common';
import { BaseWsExceptionFilter } from '@nestjs/websockets';
import type { GameSocket } from './socket-auth';

interface GameError {
  code: string;
  message: string;
}

const MESSAGES = new Map([
  ['not-active', 'The game is not active.'],
  ['not-your-turn', 'It is not your turn.'],
  ['invalid-cell', 'The cell must be a whole number from 0 to 8.'],
  ['cell-taken', 'The cell is already taken.'],
  ['not-finished', 'The game is not finished.'],
  ['opponent-left', 'The opponent has left the game.'],
  ['not-player', 'You are not a player of this game.'],
  ['not-found', 'The game does not exist.'],
  ['invalid-request', 'The request is not valid.'],
]);

function codeOf(exception: HttpException): string | null {
  if (exception instanceof ConflictException) {
    return exception.message;
  }
  if (exception instanceof ForbiddenException) {
    return 'not-player';
  }
  if (exception instanceof NotFoundException) {
    return 'not-found';
  }
  return exception instanceof BadRequestException ? 'invalid-request' : null;
}

@Catch()
export class GameErrorFilter extends BaseWsExceptionFilter {
  override catch(exception: unknown, host: ArgumentsHost): void {
    const code = exception instanceof HttpException ? codeOf(exception) : null;
    if (code === null) {
      super.catch(exception, host);
      return;
    }
    const error: GameError = { code, message: MESSAGES.get(code) ?? code };
    host.switchToWs().getClient<GameSocket>().emit('game:error', error);
  }
}
