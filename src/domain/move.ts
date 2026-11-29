import { BOARD_SIZE, type Board, type Mark } from './board';
import type { GameResult, GameStatus } from './game-state';
import { findOutcome } from './outcome';

interface MoveState {
  status: GameStatus;
  board: Board;
  nextTurn: Mark;
}

type MoveRejection =
  'not-active' | 'not-your-turn' | 'invalid-cell' | 'cell-taken';

type MoveResult =
  | {
      ok: true;
      board: Board;
      nextTurn: Mark;
      status: GameStatus;
      result: GameResult;
      winner: Mark | null;
    }
  | { ok: false; reason: MoveRejection };

export function applyMove(
  state: MoveState,
  mark: Mark,
  cell: number,
): MoveResult {
  if (state.status !== 'active') {
    return { ok: false, reason: 'not-active' };
  }
  if (state.nextTurn !== mark) {
    return { ok: false, reason: 'not-your-turn' };
  }
  if (!Number.isInteger(cell) || cell < 0 || cell >= BOARD_SIZE) {
    return { ok: false, reason: 'invalid-cell' };
  }
  if (state.board[cell] !== null) {
    return { ok: false, reason: 'cell-taken' };
  }
  const board = state.board.map((value, index) =>
    index === cell ? mark : value,
  );
  const outcome = findOutcome(board);
  return {
    ok: true,
    board,
    nextTurn: mark === 'X' ? 'O' : 'X',
    status: outcome ? 'finished' : 'active',
    result: outcome?.result ?? null,
    winner: outcome?.winner ?? null,
  };
}
