export type PuzzleGame = "mines" | "lights" | "code-breaker";
export type PuzzleLevel = "easy" | "medium" | "hard";
export type PuzzleState = {
  game: PuzzleGame;
  difficulty: PuzzleLevel;
  size: number;
  cells: number[];
  opened: number[];
  flags: number[];
  questions?: number[];
  code: number[];
  guesses: { digits: number[]; exact: number; near: number }[];
  limit: number;
  started: boolean;
  moves: number;
  score: number;
  outcome: "playing" | "won" | "lost";
};
export type PuzzleView = Omit<PuzzleState, "code"> & { code?: number[] };
const level = (d: PuzzleLevel) => ["easy", "medium", "hard"].indexOf(d);
export function lightToggle(cells: number[], size: number, index: number) {
  const next = [...cells],
    r = Math.floor(index / size),
    c = index % size;
  for (const [dr, dc] of [
    [0, 0],
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ])
    if (r + dr >= 0 && r + dr < size && c + dc >= 0 && c + dc < size) {
      const at = (r + dr) * size + c + dc;
      next[at] = 1 - next[at];
    }
  return next;
}
export function newPuzzle(
  game: PuzzleGame,
  difficulty: PuzzleLevel = "easy",
  random = Math.random,
): PuzzleState {
  const d = level(difficulty),
    size =
      game === "mines"
        ? [6, 10, 14][d]
        : game === "lights"
          ? [3, 4, 5][d]
          : [4, 4, 5][d];
  const s: PuzzleState = {
    game,
    difficulty,
    size,
    cells: Array(game === "code-breaker" ? 0 : size * size).fill(0),
    opened: [],
    flags: [],
    questions: [],
    code: [],
    guesses: [],
    limit:
      game === "mines"
        ? [5, 18, 42][d]
        : game === "code-breaker"
          ? [12, 9, 10][d]
          : 0,
    started: false,
    moves: 0,
    score: 0,
    outcome: "playing",
  };
  if (game === "lights") {
    for (let i = 0; i < size * size * 2; i++)
      if (random() < 0.5)
        s.cells = lightToggle(s.cells, size, i % (size * size));
    if (s.cells.every((n) => !n)) s.cells = lightToggle(s.cells, size, 0);
  }
  if (game === "code-breaker")
    s.code = Array.from({ length: size }, () => Math.floor(random() * 6));
  return s;
}
const neighbors = (at: number, size: number) => {
  const r = Math.floor(at / size),
    c = at % size;
  return [-1, 0, 1].flatMap((dr) =>
    [-1, 0, 1].flatMap((dc) =>
      (dr || dc) && r + dr >= 0 && r + dr < size && c + dc >= 0 && c + dc < size
        ? [(r + dr) * size + c + dc]
        : [],
    ),
  );
};
export function mineChordTargets(
  state: Pick<PuzzleState, "size" | "cells" | "opened" | "flags">,
  index: number,
) {
  const count = state.cells[index];
  if (!(count > 0) || !state.opened.includes(index)) return [];
  const nearby = neighbors(index, state.size);
  if (nearby.filter((cell) => state.flags.includes(cell)).length !== count)
    return [];
  return nearby.filter(
    (cell) => !state.flags.includes(cell) && !state.opened.includes(cell),
  );
}

function revealMines(state: PuzzleState, targets: number[]) {
  const hit = targets.find((cell) => state.cells[cell] === -1);
  if (hit !== undefined) {
    state.opened.push(hit);
    state.outcome = "lost";
    return;
  }
  const seen = new Set(state.opened);
  while (targets.length) {
    const cell = targets.pop()!;
    if (
      seen.has(cell) ||
      state.flags.includes(cell) ||
      state.cells[cell] === -1
    )
      continue;
    seen.add(cell);
    if (state.cells[cell] === 0) targets.push(...neighbors(cell, state.size));
  }
  state.opened = [...seen];
  state.questions = state.questions?.filter((index) => !seen.has(index));
  if (state.opened.length === state.cells.length - state.limit)
    state.outcome = "won";
}
export function codeFeedback(code: number[], guess: number[]) {
  let exact = 0;
  const a = Array(6).fill(0),
    b = Array(6).fill(0);
  code.forEach((v, i) => {
    if (v === guess[i]) exact++;
    else {
      a[v]++;
      b[guess[i]]++;
    }
  });
  return { exact, near: a.reduce((sum, n, i) => sum + Math.min(n, b[i]), 0) };
}
export function movePuzzle(
  s: PuzzleState,
  input: Record<string, unknown>,
  random = Math.random,
): PuzzleState | null {
  if (s.outcome !== "playing") return null;
  const n: PuzzleState = JSON.parse(JSON.stringify(s));
  if (s.game === "code-breaker") {
    const guess = input.digits;
    if (
      input.kind !== "guess" ||
      !Array.isArray(guess) ||
      guess.length !== s.size ||
      guess.some((d) => !Number.isInteger(d) || d < 0 || d > 5)
    )
      return null;
    const result = codeFeedback(s.code, guess);
    n.guesses.push({ digits: [...guess], ...result });
    if (result.exact === s.size) n.outcome = "won";
    else if (n.guesses.length >= s.limit) n.outcome = "lost";
  } else {
    const at = input.index;
    if (!Number.isInteger(at) || Number(at) < 0 || Number(at) >= s.cells.length)
      return null;
    const i = Number(at);
    if (s.game === "lights") {
      if (input.kind !== "toggle") return null;
      n.cells = lightToggle(s.cells, s.size, i);
      if (n.cells.every((v) => !v)) n.outcome = "won";
    } else if (input.kind === "flag" || input.kind === "question") {
      if (s.opened.includes(i)) return null;
      n.questions ??= [];
      const flagged = n.flags.indexOf(i);
      const questioned = n.questions.indexOf(i);
      if (input.kind === "question") {
        if (flagged >= 0) n.flags.splice(flagged, 1);
        if (questioned >= 0) n.questions.splice(questioned, 1);
        else n.questions.push(i);
      } else if (flagged >= 0) n.flags.splice(flagged, 1);
      else {
        if (n.flags.length >= s.limit) return null;
        n.flags.push(i);
        if (questioned >= 0) n.questions.splice(questioned, 1);
      }
    } else if (input.kind === "chord") {
      const targets = mineChordTargets(s, i);
      if (!targets.length) return null;
      revealMines(n, targets);
    } else if (input.kind === "reveal") {
      if (s.opened.includes(i) || s.flags.includes(i)) return null;
      if (!s.started) {
        const row = Math.floor(i / s.size),
          column = i % s.size;
        const available = n.cells.flatMap((_, j) =>
          Math.max(
            Math.abs(Math.floor(j / s.size) - row),
            Math.abs((j % s.size) - column),
          ) > 2
            ? [j]
            : [],
        );
        for (let k = available.length - 1; k > 0; k--) {
          const j = Math.floor(random() * (k + 1));
          [available[j], available[k]] = [available[k], available[j]];
        }
        for (const j of available.slice(0, s.limit)) n.cells[j] = -1;
        for (let j = 0; j < n.cells.length; j++)
          if (n.cells[j] !== -1)
            n.cells[j] = neighbors(j, s.size).filter(
              (k) => n.cells[k] === -1,
            ).length;
        n.started = true;
      }
      revealMines(n, [i]);
    } else return null;
  }
  n.moves++;
  n.score = n.outcome === "won" ? 100 : 0;
  return n;
}
export function puzzleView(s: PuzzleState): PuzzleView {
  const { code, ...rest } = s;
  return {
    ...rest,
    cells:
      s.game === "mines" && s.outcome === "playing"
        ? s.cells.map((v, i) => (s.opened.includes(i) ? v : -2))
        : [...s.cells],
    ...(s.game === "code-breaker" && s.outcome !== "playing"
      ? { code: [...code] }
      : {}),
  };
}
