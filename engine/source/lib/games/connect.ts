export type Disc = "green" | "gold";
export type ConnectState = {
  board: (Disc | null)[];
  turn: Disc;
  winner: Disc | null;
  line: number[];
  draw: boolean;
};
export function newConnect(turn: Disc = "green"): ConnectState {
  return {
    board: Array(42).fill(null),
    turn,
    winner: null,
    line: [],
    draw: false,
  };
}
export function dropDisc(state: ConnectState, column: number) {
  if (
    !Number.isInteger(column) ||
    column < 0 ||
    column > 6 ||
    state.winner ||
    state.draw
  )
    return null;
  let row = 5;
  while (row >= 0 && state.board[row * 7 + column]) row--;
  if (row < 0) return null;
  const index = row * 7 + column;
  const board = [...state.board];
  board[index] = state.turn;
  let line: number[] = [];
  for (const [dr, dc] of [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ]) {
    const chain = [index];
    for (const sign of [-1, 1]) {
      let r = row + dr * sign,
        c = column + dc * sign;
      while (
        r >= 0 &&
        r < 6 &&
        c >= 0 &&
        c < 7 &&
        board[r * 7 + c] === state.turn
      ) {
        chain.push(r * 7 + c);
        r += dr * sign;
        c += dc * sign;
      }
    }
    if (chain.length >= 4) {
      line = chain;
      break;
    }
  }
  const next: ConnectState = {
    board,
    turn: state.turn === "green" ? "gold" : "green",
    winner: line.length ? state.turn : null,
    line,
    draw: !line.length && board.every(Boolean),
  };
  return { state: next, index, row, disc: state.turn };
}
