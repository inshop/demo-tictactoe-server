export type Mark = 'X' | 'O';
export type Cell = Mark | null;
export type Board = readonly Cell[];

export const BOARD_SIZE = 9;

export function createBoard(): Board {
  return Array.from({ length: BOARD_SIZE }, () => null);
}
