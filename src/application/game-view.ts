import type { Board, Mark } from '../domain/board';
import type { GameResult, GameStatus } from '../domain/game-state';
import type { GameEntity } from '../persistence/game.entity';
import type { PlayerEntity } from '../persistence/player.entity';

interface PublicPlayer {
  id: string;
  name: string;
}

export interface PublicGame {
  id: string;
  x: PublicPlayer;
  o: PublicPlayer | null;
  board: Board;
  nextTurn: Mark;
  status: GameStatus;
  result: GameResult;
  winner: Mark | null;
}

function toPublicPlayer(player: PlayerEntity): PublicPlayer {
  return { id: player.id, name: player.name };
}

export function toPublicGame(game: GameEntity): PublicGame {
  return {
    id: game.id,
    x: toPublicPlayer(game.xPlayer),
    o: game.oPlayer ? toPublicPlayer(game.oPlayer) : null,
    board: [...game.board],
    nextTurn: game.nextTurn,
    status: game.status,
    result: game.result,
    winner: game.winner,
  };
}
