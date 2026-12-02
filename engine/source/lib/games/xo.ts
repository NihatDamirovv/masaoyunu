export type Mark = "X" | "O";
export type Cell = Mark | null;
export type Outcome = { winner: Mark | "draw" | null; line: number[] };

const winningLines = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function getOutcome(board: readonly Cell[]): Outcome {
  for (const line of winningLines) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  return { winner: board.every(Boolean) ? "draw" : null, line: [] };
}

export interface Match {
  board: Cell[];
  turn: Mark;
  starter: Mark;
  round: number;
  scores: Record<Mark | "draw", number>;
}

export type MatchAction =
  | { type: "move"; index: number }
  | { type: "next-round" }
  | { type: "restart-round" }
  | { type: "reset-match" };

export function createMatch(): Match {
  return {
    board: Array<Cell>(9).fill(null),
    turn: "X",
    starter: "X",
    round: 1,
    scores: { X: 0, O: 0, draw: 0 },
  };
}

export function matchReducer(state: Match, action: MatchAction): Match {
  const outcome = getOutcome(state.board);
  switch (action.type) {
    case "reset-match":
      return createMatch();
    case "restart-round":
      // A finished round must advance, so its score cannot be counted twice.
      if (outcome.winner) return state;
      return {
        ...state,
        board: Array<Cell>(9).fill(null),
        turn: state.starter,
      };
    case "next-round": {
      if (!outcome.winner) return state;
      const starter = state.starter === "X" ? "O" : "X";
      return {
        ...state,
        board: Array<Cell>(9).fill(null),
        turn: starter,
        starter,
        round: state.round + 1,
      };
    }
    case "move": {
      if (
        outcome.winner ||
        !Number.isInteger(action.index) ||
        action.index < 0 ||
        action.index > 8 ||
        state.board[action.index]
      )
        return state;
      const board = [...state.board];
      board[action.index] = state.turn;
      const { winner } = getOutcome(board);
      return {
        ...state,
        board,
        turn: state.turn === "X" ? "O" : "X",
        scores: winner
          ? { ...state.scores, [winner]: state.scores[winner] + 1 }
          : state.scores,
      };
    }
  }
}
