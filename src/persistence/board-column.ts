import type { ValueTransformer } from 'typeorm';
import type { Board, Cell } from '../domain/board';

const EMPTY_CELL = '-';

export const boardColumn: ValueTransformer = {
  to: (board: Board): string =>
    board.map((cell) => cell ?? EMPTY_CELL).join(''),
  from: (text: string): Board =>
    Array.from(text, (char): Cell =>
      char === EMPTY_CELL ? null : (char as Cell),
    ),
};
