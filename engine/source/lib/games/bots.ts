import { getOutcome, type Cell, type Mark } from "./xo";
import { dropDisc, type ConnectState, type Disc } from "./connect";
export const difficulties = ["easy", "medium", "hard"] as const;
export type Difficulty = (typeof difficulties)[number];
const pick = <T>(values: T[], random: () => number) =>
  values[Math.min(values.length - 1, Math.floor(random() * values.length))];
export function xoBot(
  board: readonly Cell[],
  mark: Mark,
  difficulty: Difficulty,
  random = Math.random,
): number | null {
  if (getOutcome(board).winner) return null;
  const empty = board.flatMap((v, i) => (v === null ? [i] : [])),
    other = mark === "X" ? "O" : "X";
  if (difficulty === "easy") return pick(empty, random) ?? null;
  const win = (side: Mark) =>
    empty.find((i) => {
      const next = [...board];
      next[i] = side;
      return getOutcome(next).winner === side;
    });
  const immediate = win(mark) ?? win(other);
  if (immediate !== undefined) return immediate;
  if (difficulty === "medium") return pick(empty, random) ?? null;
  function evaluate(cells: Cell[], turn: Mark, depth: number): number {
    const result = getOutcome(cells).winner;
    if (result)
      return result === "draw" ? 0 : result === mark ? 10 - depth : depth - 10;
    const scores = cells.flatMap((v, i) => {
      if (v) return [];
      const next = [...cells];
      next[i] = turn;
      return [evaluate(next, turn === "X" ? "O" : "X", depth + 1)];
    });
    return turn === mark ? Math.max(...scores) : Math.min(...scores);
  }
  let best = -Infinity,
    choice = empty[0];
  for (const i of [4, 0, 2, 6, 8, 1, 3, 5, 7].filter(
    (i) => board[i] === null,
  )) {
    const next = [...board];
    next[i] = mark;
    const score = evaluate(next, other, 0);
    if (score > best) {
      best = score;
      choice = i;
    }
  }
  return choice ?? null;
}
const columns = [3, 2, 4, 1, 5, 0, 6];
function connectValue(state: ConnectState, mark: Disc) {
  let score = 0;
  for (let r = 0; r < 6; r++)
    for (let c = 0; c < 7; c++)
      for (const [dr, dc] of [
        [0, 1],
        [1, 0],
        [1, 1],
        [1, -1],
      ]) {
        const endR = r + dr * 3,
          endC = c + dc * 3;
        if (endR < 0 || endR > 5 || endC < 0 || endC > 6) continue;
        let ours = 0,
          theirs = 0;
        for (let n = 0; n < 4; n++) {
          const cell = state.board[(r + dr * n) * 7 + c + dc * n];
          if (cell === mark) ours++;
          else if (cell) theirs++;
        }
        if (!theirs) score += [0, 1, 8, 60, 100000][ours];
        if (!ours) score -= [0, 1, 10, 75, 100000][theirs];
      }
  return (
    score + state.board.filter((v, i) => i % 7 === 3 && v === mark).length * 3
  );
}
export function connectBot(
  state: ConnectState,
  difficulty: Difficulty,
  random = Math.random,
): number | null {
  if (state.winner || state.draw) return null;
  const legal = columns.filter((c) => !state.board[c]);
  if (!legal.length) return null;
  if (difficulty === "easy") return pick(legal, random);
  const mark = state.turn,
    other: Disc = mark === "green" ? "gold" : "green";
  const win = legal.find((c) => dropDisc(state, c)?.state.winner === mark);
  if (win !== undefined) return win;
  const block = legal.find(
    (c) => dropDisc({ ...state, turn: other }, c)?.state.winner === other,
  );
  if (block !== undefined) return block;
  function search(
    node: ConnectState,
    depth: number,
    alpha: number,
    beta: number,
  ): number {
    if (node.winner)
      return node.winner === mark ? 100000 + depth : -100000 - depth;
    if (node.draw) return 0;
    if (depth === 0) return connectValue(node, mark);
    const maximizing = node.turn === mark;
    let best = maximizing ? -Infinity : Infinity;
    for (const c of columns) {
      const child = dropDisc(node, c);
      if (!child) continue;
      const value = search(child.state, depth - 1, alpha, beta);
      best = maximizing ? Math.max(best, value) : Math.min(best, value);
      if (maximizing) alpha = Math.max(alpha, best);
      else beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
  let best = -Infinity,
    choice = legal[0];
  for (const c of legal) {
    const value = search(
      dropDisc(state, c)!.state,
      difficulty === "hard" ? 4 : 1,
      -Infinity,
      Infinity,
    );
    if (value > best) {
      best = value;
      choice = c;
    }
  }
  return choice;
}
export type SeenCard = { index: number; value: number };
export function rememberCard(
  memory: SeenCard[],
  card: SeenCard,
  difficulty: Difficulty,
): SeenCard[] {
  return [...memory.filter((c) => c.index !== card.index), card].slice(
    -{ easy: 2, medium: 8, hard: 16 }[difficulty],
  );
}
/** Only public observations are accepted; the hidden deck is never passed in. */
export function memoryBot(
  memory: readonly SeenCard[],
  available: number[],
  opened: readonly SeenCard[],
  random = Math.random,
): number | null {
  const choices = available.filter((i) => !opened.some((c) => c.index === i));
  if (!choices.length) return null;
  const known = memory.filter((c) => choices.includes(c.index));
  if (opened.length) {
    const match = known.find((c) => c.value === opened[0].value);
    if (match) return match.index;
  } else {
    const pair = known.find((c) =>
      known.some((other) => other.index !== c.index && other.value === c.value),
    );
    if (pair) return pair.index;
  }
  const unseen = choices.filter((i) => !known.some((c) => c.index === i));
  return pick(unseen.length ? unseen : choices, random);
}
