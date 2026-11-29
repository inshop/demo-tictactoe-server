import type { Board, Cell, Mark } from './board';
import { findOutcome } from './outcome';

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function boardWith(cells: number[], mark: Mark): Board {
  return Array.from({ length: 9 }, (_, i): Cell =>
    cells.includes(i) ? mark : null,
  );
}

describe('findOutcome', () => {
  it.each(
    LINES.flatMap((line) => [[line, 'X'] as const, [line, 'O'] as const]),
  )('finds a win on line %j for %s', (line, mark) => {
    expect(findOutcome(boardWith(line, mark))).toEqual({
      result: 'win',
      winner: mark,
    });
  });

  it('finds a draw on a full board with no line', () => {
    const board: Board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', 'X'];

    expect(findOutcome(board)).toEqual({ result: 'draw', winner: null });
  });

  it('returns null on a board that is not full and has no line', () => {
    expect(findOutcome(boardWith([0, 1], 'X'))).toBeNull();
  });
});
