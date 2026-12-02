export type ReversiSide = 1 | -1;
export type ReversiState = {
  cells: number[];
  turn: ReversiSide;
  difficulty: "easy" | "medium" | "hard";
  outcome: "playing" | "won" | "lost" | "draw";
  score: number;
  moves: number;
  frames: number[][];
  passed: ReversiSide[];
};
export function newReversi(
  difficulty: ReversiState["difficulty"] = "easy",
): ReversiState {
  const cells = Array(64).fill(0);
  cells[27] = cells[36] = -1;
  cells[28] = cells[35] = 1;
  return {
    cells,
    turn: 1,
    difficulty,
    outcome: "playing",
    score: 0,
    moves: 0,
    frames: [],
    passed: [],
  };
}
export function reversiFlips(
  cells: number[],
  index: number,
  side: ReversiSide,
) {
  if (
    !Number.isInteger(index) ||
    index < 0 ||
    index >= 64 ||
    cells[index] !== 0
  )
    return [];
  const flips: number[] = [],
    r = Math.floor(index / 8),
    c = index % 8;
  for (const dr of [-1, 0, 1])
    for (const dc of [-1, 0, 1]) {
      if (!dr && !dc) continue;
      const line: number[] = [];
      let row = r + dr,
        col = c + dc;
      while (
        row >= 0 &&
        row < 8 &&
        col >= 0 &&
        col < 8 &&
        cells[row * 8 + col] === -side
      ) {
        line.push(row * 8 + col);
        row += dr;
        col += dc;
      }
      if (
        line.length &&
        row >= 0 &&
        row < 8 &&
        col >= 0 &&
        col < 8 &&
        cells[row * 8 + col] === side
      )
        flips.push(...line);
    }
  return flips;
}
export function reversiMoves(cells: number[], side: ReversiSide) {
  return cells.flatMap((v, i) =>
    v === 0 && reversiFlips(cells, i, side).length ? [i] : [],
  );
}
function apply(cells: number[], at: number, side: ReversiSide) {
  const next = [...cells];
  next[at] = side;
  for (const i of reversiFlips(cells, at, side)) next[i] = side;
  return next;
}
function advance(s: ReversiState, at: number): ReversiState {
  const cells = apply(s.cells, at, s.turn),
    other = (s.turn === 1 ? -1 : 1) as ReversiSide;
  let turn = other,
    outcome: ReversiState["outcome"] = "playing";
  const passed: ReversiSide[] = [];
  if (!reversiMoves(cells, other).length) {
    passed.push(other);
    if (reversiMoves(cells, s.turn).length) turn = s.turn;
    else {
      const balance = cells.reduce((n, v) => n + v, 0);
      outcome = balance > 0 ? "won" : balance < 0 ? "lost" : "draw";
    }
  }
  return {
    ...s,
    cells,
    turn,
    outcome,
    score: outcome === "won" ? 100 : 0,
    moves: s.moves + 1,
    frames: [],
    passed,
  };
}
function evaluation(cells: number[]) {
  let value = 0;
  for (let i = 0; i < 64; i++) {
    const p = cells[i];
    if (!p) continue;
    const r = Math.floor(i / 8),
      c = i % 8;
    value +=
      p *
      ([0, 7, 56, 63].includes(i)
        ? 130
        : r === 0 || r === 7 || c === 0 || c === 7
          ? 12
          : 1);
    for (const corner of [0, 7, 56, 63])
      if (
        !cells[corner] &&
        Math.abs(r - Math.floor(corner / 8)) <= 1 &&
        Math.abs(c - (corner % 8)) <= 1
      )
        value -= p * 35;
  }
  return (
    value + 5 * (reversiMoves(cells, 1).length - reversiMoves(cells, -1).length)
  );
}
export function reversiBot(s: ReversiState, random = Math.random) {
  const legal = reversiMoves(s.cells, s.turn);
  if (!legal.length) return null;
  if (s.difficulty === "easy")
    return legal[Math.floor(random() * legal.length)];
  if (s.difficulty === "medium")
    return legal.reduce((best, i) =>
      reversiFlips(s.cells, i, s.turn).length >
      reversiFlips(s.cells, best, s.turn).length
        ? i
        : best,
    );
  let budget = 5000;
  function search(
    cells: number[],
    side: ReversiSide,
    depth: number,
    alpha: number,
    beta: number,
  ): number {
    const moves = reversiMoves(cells, side),
      other = (side === 1 ? -1 : 1) as ReversiSide;
    if (!moves.length) {
      if (!reversiMoves(cells, other).length) {
        const balance = cells.reduce((n, v) => n + v, 0);
        return balance === 0 ? 0 : Math.sign(balance) * 100000 + balance;
      }
      if (depth > 0) return search(cells, other, depth - 1, alpha, beta);
    }
    if (depth <= 0 || --budget < 0) return evaluation(cells);
    let best = side === 1 ? -Infinity : Infinity;
    for (const i of moves) {
      const score = search(
        apply(cells, i, side),
        other,
        depth - 1,
        alpha,
        beta,
      );
      best = side === 1 ? Math.max(best, score) : Math.min(best, score);
      if (side === 1) alpha = Math.max(alpha, best);
      else beta = Math.min(beta, best);
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = s.turn === 1 ? -Infinity : Infinity,
    chosen = legal[0];
  for (const i of legal) {
    const score = search(
      apply(s.cells, i, s.turn),
      (s.turn === 1 ? -1 : 1) as ReversiSide,
      3,
      -Infinity,
      Infinity,
    );
    if (s.turn === 1 ? score > best : score < best) {
      best = score;
      chosen = i;
    }
  }
  return chosen;
}
export function moveReversi(
  s: ReversiState,
  index: unknown,
  withBot = true,
  random = Math.random,
): ReversiState | null {
  if (
    s.outcome !== "playing" ||
    (withBot && s.turn !== 1) ||
    !Number.isInteger(index) ||
    !reversiFlips(s.cells, Number(index), s.turn).length
  )
    return null;
  let next = advance(s, Number(index));
  const frames = [next.cells],
    passed = [...next.passed];
  while (withBot && next.outcome === "playing" && next.turn === -1) {
    const at = reversiBot(next, random)!;
    next = advance(next, at);
    frames.push(next.cells);
    passed.push(...next.passed);
  }
  return { ...next, frames, passed };
}
