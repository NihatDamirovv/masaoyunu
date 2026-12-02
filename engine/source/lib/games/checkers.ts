// Russian draughts: captured pieces stay as blockers until the turn ends.
import type { BoardLastMoves } from "./board-last-moves";
export type DraughtPiece = 0 | 1 | 2 | -1 | -2;
export type DraughtMove = {
  path: number[];
  captures: number[];
  piece: DraughtPiece;
};
export type DraughtState = {
  cells: DraughtPiece[];
  turn: 1 | -1;
  difficulty: "easy" | "medium" | "hard";
  outcome: "playing" | "won" | "lost" | "draw";
  score: number;
  moves: number;
  quietKings: number;
  stable: number;
  endgame: number;
  endgameRule: string;
  history: string[];
  frames: DraughtPiece[][];
  lastMoves?: BoardLastMoves;
};
const directions = [
  [-1, -1],
  [-1, 1],
  [1, -1],
  [1, 1],
];
const square = (r: number, c: number) =>
  r >= 0 && r < 8 && c >= 0 && c < 8 ? r * 8 + c : -1;
const crown = (piece: DraughtPiece, i: number): DraughtPiece =>
  Math.abs(piece) === 1 && Math.floor(i / 8) === (piece > 0 ? 0 : 7)
    ? ((piece * 2) as DraughtPiece)
    : piece;
const key = (cells: DraughtPiece[], turn: number) =>
  cells.join(",") + ":" + turn;
export function newDraughts(
  difficulty: DraughtState["difficulty"] = "easy",
): DraughtState {
  const cells = Array.from({ length: 64 }, (_, i): DraughtPiece =>
    (Math.floor(i / 8) + (i % 8)) % 2 === 0 ? 0 : i < 24 ? -1 : i >= 40 ? 1 : 0,
  );
  return {
    cells,
    turn: 1,
    difficulty,
    outcome: "playing",
    score: 0,
    moves: 0,
    quietKings: 0,
    stable: 0,
    endgame: 0,
    endgameRule: "",
    history: [key(cells, 1)],
    frames: [],
  };
}
export function draughtMoves(
  cells: DraughtPiece[],
  side: 1 | -1,
): DraughtMove[] {
  const captures: DraughtMove[] = [];
  function jump(
    board: DraughtPiece[],
    at: number,
    piece: DraughtPiece,
    path: number[],
    taken: number[],
  ) {
    let continued = false;
    for (const [dr, dc] of directions) {
      let r = Math.floor(at / 8) + dr,
        c = (at % 8) + dc,
        i = square(r, c);
      if (Math.abs(piece) === 2)
        while (i >= 0 && board[i] === 0) {
          r += dr;
          c += dc;
          i = square(r, c);
        }
      if (i < 0 || board[i] * side >= 0 || taken.includes(i)) continue;
      const victim = i;
      r += dr;
      c += dc;
      i = square(r, c);
      while (i >= 0 && board[i] === 0) {
        continued = true;
        const next = [...board],
          promoted = crown(piece, i);
        next[at] = 0;
        next[i] = promoted;
        jump(next, i, promoted, [...path, i], [...taken, victim]);
        if (Math.abs(piece) === 1) break;
        r += dr;
        c += dc;
        i = square(r, c);
      }
    }
    if (!continued && taken.length)
      captures.push({ path, captures: taken, piece });
  }
  for (let i = 0; i < 64; i++)
    if (cells[i] * side > 0) jump(cells, i, cells[i], [i], []);
  if (captures.length) return captures;
  const moves: DraughtMove[] = [];
  for (let at = 0; at < 64; at++)
    if (cells[at] * side > 0) {
      const piece = cells[at];
      for (const [dr, dc] of directions) {
        if (Math.abs(piece) === 1 && dr !== -side) continue;
        let r = Math.floor(at / 8) + dr,
          c = (at % 8) + dc,
          i = square(r, c);
        while (i >= 0 && cells[i] === 0) {
          moves.push({ path: [at, i], captures: [], piece: crown(piece, i) });
          if (Math.abs(piece) === 1) break;
          r += dr;
          c += dc;
          i = square(r, c);
        }
      }
    }
  return moves;
}
export function applyDraughtMove(cells: DraughtPiece[], m: DraughtMove) {
  const next = [...cells];
  next[m.path[0]] = 0;
  for (const i of m.captures) next[i] = 0;
  next[m.path.at(-1)!] = m.piece;
  return next;
}
function advance(s: DraughtState, m: DraughtMove): DraughtState {
  const cells = applyDraughtMove(s.cells, m),
    turn = s.turn === 1 ? -1 : 1;
  const promoted = Math.abs(s.cells[m.path[0]]) !== Math.abs(m.piece);
  const quietKings =
    !m.captures.length && Math.abs(s.cells[m.path[0]]) === 2
      ? s.quietKings + 1
      : 0;
  const stable = !m.captures.length && !promoted ? s.stable + 1 : 0;
  const count = cells.filter(Boolean).length,
    kings = cells.filter((p) => Math.abs(p) === 2);
  const lone = [1, -1].find(
    (side) =>
      cells.filter((p) => p * side > 0).length === 1 &&
      cells.includes((side * 2) as DraughtPiece),
  );
  let endLimit = 0;
  if (lone) {
    const other = cells.filter((p) => p * lone < 0),
      at = cells.indexOf((lone * 2) as DraughtPiece);
    if (other.length <= 2 && other.some((p) => Math.abs(p) === 2))
      endLimit = 10;
    else if (
      other.length === 3 &&
      other.some((p) => Math.abs(p) === 2) &&
      Math.floor(at / 8) + (at % 8) === 7
    )
      endLimit = 10;
    else if (other.every((p) => Math.abs(p) === 2)) endLimit = 30;
  }
  const endgameRule = endLimit ? `${lone}:${endLimit}` : "";
  const endgame =
    endLimit && !m.captures.length && !promoted
      ? (s.endgameRule === endgameRule ? s.endgame : 0) + 1
      : 0;
  const history = m.captures.length || promoted ? [] : s.history;
  const position = key(cells, turn),
    nextHistory = [...history, position];
  let outcome: DraughtState["outcome"] = "playing";
  if (!draughtMoves(cells, turn).length)
    outcome = s.turn === 1 ? "won" : "lost";
  else if (
    nextHistory.filter((k) => k === position).length >= 3 ||
    quietKings >= 30 ||
    (endLimit && endgame >= endLimit) ||
    (kings.some((p) => p > 0) &&
      kings.some((p) => p < 0) &&
      ((count <= 5 && stable >= 60) || (count <= 7 && stable >= 120)))
  )
    outcome = "draw";
  return {
    ...s,
    cells,
    turn,
    outcome,
    score: outcome === "won" ? 100 : 0,
    moves: s.moves + 1,
    quietKings,
    stable,
    endgame,
    endgameRule,
    history: nextHistory,
    frames: [],
    lastMoves: {
      ...s.lastMoves,
      [s.turn === 1 ? "white" : "black"]: [m.path[0], m.path.at(-1)!],
    },
  };
}
function evaluate(cells: DraughtPiece[]) {
  return cells.reduce<number>(
    (sum, p, i) =>
      sum +
      (p === 0
        ? 0
        : Math.sign(p) *
          (Math.abs(p) === 2
            ? 330
            : 100 + (p > 0 ? 7 - Math.floor(i / 8) : Math.floor(i / 8)) * 4)),
    0,
  );
}
export function draughtBot(
  s: DraughtState,
  random = Math.random,
): DraughtMove | null {
  const choices = draughtMoves(s.cells, s.turn);
  if (!choices.length) return null;
  if (s.difficulty === "easy")
    return choices[Math.floor(random() * choices.length)];
  let budget = s.difficulty === "hard" ? 7000 : 1200;
  function search(
    cells: DraughtPiece[],
    side: 1 | -1,
    depth: number,
    alpha: number,
    beta: number,
  ): number {
    const moves = draughtMoves(cells, side);
    if (!moves.length) return side === 1 ? -100000 - depth : 100000 + depth;
    if (!depth || --budget <= 0) return evaluate(cells);
    let best = side === 1 ? -Infinity : Infinity;
    for (const m of moves) {
      const value = search(
        applyDraughtMove(cells, m),
        side === 1 ? -1 : 1,
        depth - 1,
        alpha,
        beta,
      );
      best = side === 1 ? Math.max(best, value) : Math.min(best, value);
      if (side === 1) alpha = Math.max(alpha, best);
      else beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = s.turn === 1 ? -Infinity : Infinity,
    selected = choices[0];
  // Rotate equal choices without changing the search strength.
  const offset = Math.floor(random() * choices.length);
  for (let i = 0; i < choices.length; i++) {
    const m = choices[(i + offset) % choices.length];
    const value = search(
      applyDraughtMove(s.cells, m),
      s.turn === 1 ? -1 : 1,
      s.difficulty === "hard" ? 4 : 2,
      -Infinity,
      Infinity,
    );
    if (s.turn === 1 ? value > best : value < best) {
      best = value;
      selected = m;
    }
  }
  return selected;
}
function moveFrames(cells: DraughtPiece[], m: DraughtMove) {
  const frames: DraughtPiece[][] = [],
    board = [...cells];
  let piece = board[m.path[0]];
  for (let n = 1; n < m.path.length; n++) {
    board[m.path[n - 1]] = 0;
    piece = crown(piece, m.path[n]);
    board[m.path[n]] = piece;
    frames.push([...board]);
  }
  for (const i of m.captures) board[i] = 0;
  if (m.captures.length) frames.push([...board]);
  return frames;
}
export function playDraughts(
  s: DraughtState,
  path: unknown,
  bot = true,
  random = Math.random,
): DraughtState | null {
  if (
    s.outcome !== "playing" ||
    (bot && s.turn !== 1) ||
    !Array.isArray(path) ||
    path.length < 2 ||
    path.length > 13 ||
    path.some((i) => !Number.isInteger(i) || i < 0 || i > 63)
  )
    return null;
  const move = draughtMoves(s.cells, s.turn).find(
    (m) =>
      m.path.length === path.length && m.path.every((i, n) => i === path[n]),
  );
  if (!move) return null;
  const frames = moveFrames(s.cells, move);
  let next = advance(s, move);
  if (bot && next.outcome === "playing") {
    const reply = draughtBot(next, random)!;
    frames.push(...moveFrames(next.cells, reply));
    next = advance(next, reply);
  }
  return { ...next, frames };
}
