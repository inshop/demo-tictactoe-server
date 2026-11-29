import { createBoard, type Board, type Mark } from './board';
import type { GameStatus } from './game-state';
import { applyMove } from './move';

function state(
  overrides: { status?: GameStatus; board?: Board; nextTurn?: Mark } = {},
) {
  return {
    status: 'active' as GameStatus,
    board: createBoard(),
    nextTurn: 'X' as Mark,
    ...overrides,
  };
}

describe('applyMove', () => {
  it('lets X move first on a new active game', () => {
    const result = applyMove(state(), 'X', 4);

    expect(result).toEqual({
      ok: true,
      board: [null, null, null, null, 'X', null, null, null, null],
      nextTurn: 'O',
      status: 'active',
      result: null,
      winner: null,
    });
  });

  it('rejects O moving first', () => {
    expect(applyMove(state(), 'O', 4)).toEqual({
      ok: false,
      reason: 'not-your-turn',
    });
  });

  it.each(['waiting', 'finished', 'abandoned'] as const)(
    'rejects a move in a %s game',
    (status) => {
      expect(applyMove(state({ status }), 'X', 0)).toEqual({
        ok: false,
        reason: 'not-active',
      });
    },
  );

  it.each([-1, 9, 1.5])('rejects cell %s', (cell) => {
    expect(applyMove(state(), 'X', cell)).toEqual({
      ok: false,
      reason: 'invalid-cell',
    });
  });

  it('rejects a taken cell', () => {
    const board: Board = ['O', null, null, null, null, null, null, null, null];

    expect(applyMove(state({ board }), 'X', 0)).toEqual({
      ok: false,
      reason: 'cell-taken',
    });
  });

  it('finishes with a win and its winner', () => {
    const board: Board = ['X', 'X', null, 'O', 'O', null, null, null, null];
    const result = applyMove(state({ board }), 'X', 2);

    expect(result).toMatchObject({
      ok: true,
      status: 'finished',
      result: 'win',
      winner: 'X',
    });
  });

  it('finishes as a draw when the last move fills the board', () => {
    const board: Board = ['X', 'O', 'X', 'X', 'O', 'O', 'O', 'X', null];
    const result = applyMove(state({ board }), 'X', 8);

    expect(result).toMatchObject({
      ok: true,
      status: 'finished',
      result: 'draw',
      winner: null,
    });
  });
});
