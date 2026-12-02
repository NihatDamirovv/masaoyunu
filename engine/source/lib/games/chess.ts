import { Chess, type Square } from "chess.js";
import type { BoardLastMoves } from "./board-last-moves";
export type ChessPiece = number;
export type ChessState = {
  cells: number[];
  turn: 1 | -1;
  difficulty: "easy" | "medium" | "hard";
  outcome: "playing" | "won" | "lost" | "draw";
  score: number;
  moves: number;
  frames: number[][];
  fen: string;
  initial: string;
  history: string[];
  check: boolean;
  lastMoves?: BoardLastMoves;
};
const types = "pnbrqk";
const name = (i: number) =>
  ("abcdefgh"[i % 8] + (8 - Math.floor(i / 8))) as Square;
const index = (s: string) => (8 - Number(s[1])) * 8 + "abcdefgh".indexOf(s[0]);
function engine(s: ChessState) {
  const c = new Chess(s.initial);
  for (const san of s.history) c.move(san);
  return c;
}
function view(
  c: Chess,
  difficulty: ChessState["difficulty"],
  initial: string,
): ChessState {
  const outcome = c.isCheckmate()
    ? c.turn() === "b"
      ? "won"
      : "lost"
    : c.isDraw()
      ? "draw"
      : "playing";
  return {
    cells: c
      .board()
      .flat()
      .map((p) =>
        p ? (types.indexOf(p.type) + 1) * (p.color === "w" ? 1 : -1) : 0,
      ),
    turn: c.turn() === "w" ? 1 : -1,
    difficulty,
    outcome,
    score: outcome === "won" ? 100 : 0,
    moves: c.history().length,
    frames: [],
    fen: c.fen(),
    initial,
    history: c.history(),
    check: c.isCheck(),
  };
}
export function newChess(
  difficulty: ChessState["difficulty"] = "easy",
  fen?: string,
) {
  const c = new Chess(fen);
  return view(c, difficulty, c.fen());
}
export function chessMoves(s: ChessState) {
  if (s.outcome !== "playing") return [];
  return engine(s)
    .moves({ verbose: true })
    .map((m) => ({
      path: [index(m.from), index(m.to)],
      promotion: m.promotion || "q",
    }));
}
const value = (c: Chess) =>
  c
    .board()
    .flat()
    .reduce(
      (n, p) =>
        n +
        (p
          ? [100, 320, 330, 500, 900, 0][types.indexOf(p.type)] *
            (p.color === "w" ? 1 : -1)
          : 0),
      0,
    );
function bot(
  c: Chess,
  difficulty: ChessState["difficulty"],
  random: () => number,
) {
  const moves = c.moves();
  if (difficulty === "easy") return moves[Math.floor(random() * moves.length)];
  let budget = 1800;
  function search(depth: number, alpha: number, beta: number): number {
    if (c.isCheckmate())
      return c.turn() === "w" ? -100000 - depth : 100000 + depth;
    if (c.isDraw()) return 0;
    if (depth === 0 || --budget < 0) return value(c);
    const white = c.turn() === "w";
    let best = white ? -Infinity : Infinity;
    for (const m of c.moves()) {
      c.move(m);
      const v = search(depth - 1, alpha, beta);
      c.undo();
      best = white ? Math.max(best, v) : Math.min(best, v);
      if (white) alpha = Math.max(alpha, best);
      else beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = Infinity,
    chosen = moves[0];
  const offset = Math.floor(random() * moves.length);
  for (let i = 0; i < moves.length; i++) {
    const m = moves[(i + offset) % moves.length];
    c.move(m);
    const v = search(difficulty === "hard" ? 2 : 1, -Infinity, Infinity);
    c.undo();
    if (v < best) {
      best = v;
      chosen = m;
    }
  }
  return chosen;
}
export function playChess(
  s: ChessState,
  path: unknown,
  withBot = true,
  random = Math.random,
  promotion: unknown = "q",
): ChessState | null {
  if (
    s.outcome !== "playing" ||
    (withBot && s.turn !== 1) ||
    !Array.isArray(path) ||
    path.length !== 2 ||
    path.some((i) => !Number.isInteger(i) || i < 0 || i > 63) ||
    !["q", "r", "b", "n"].includes(String(promotion))
  )
    return null;
  const c = engine(s);
  const lastMoves = { ...s.lastMoves };
  try {
    const moved = c.move({
      from: name(path[0]),
      to: name(path[1]),
      promotion: String(promotion),
    });
    lastMoves[moved.color === "w" ? "white" : "black"] = [
      index(moved.from),
      index(moved.to),
    ];
  } catch {
    return null;
  }
  const frames = [view(c, s.difficulty, s.initial).cells];
  if (withBot && !c.isGameOver()) {
    const moved = c.move(bot(c, s.difficulty, random));
    lastMoves.black = [index(moved.from), index(moved.to)];
    frames.push(view(c, s.difficulty, s.initial).cells);
  }
  return { ...view(c, s.difficulty, s.initial), frames, lastMoves };
}
