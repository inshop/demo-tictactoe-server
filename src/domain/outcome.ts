import type { Board, Mark } from './board';

type Outcome =
  { result: 'win'; winner: Mark } | { result: 'draw'; winner: null };

const WINNING_LINES: readonly (readonly [number, number, number])[] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function findOutcome(board: Board): Outcome | null {
  for (const [a, b, c] of WINNING_LINES) {
    const mark = board[a];
    if (mark && mark === board[b] && mark === board[c]) {
      return { result: 'win', winner: mark };
    }
  }
  return board.every((cell) => cell !== null)
    ? { result: 'draw', winner: null }
    : null;
}
