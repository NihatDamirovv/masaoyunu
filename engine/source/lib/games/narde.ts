export type NardeLevel = "easy" | "medium" | "hard";
export type NardeMove = { from: number; die: number };
export type NardeState = {
  // Positions are progress from each player's head; physical points differ by 12.
  men: [number[], number[]];
  off: [number, number];
  turn: 0 | 1;
  dice: number[];
  roll: number[];
  rollId?: number;
  rolledBy?: 0 | 1;
  headUsed: number;
  headLimit: number;
  turns: [number, number];
  opening: number[];
  difficulty: NardeLevel;
  outcome: "playing" | "won" | "lost";
  score: number;
  moves: number;
  lastBot: NardeMove[];
  lastMove?: { player: 0 | 1; from: number; to: number };
  passed: boolean;
  awaitingEnd?: boolean;
  history?: {
    men: [number[], number[]];
    off: [number, number];
    dice: number[];
    headUsed: number;
    moves: number;
  }[];
};
export function nardeResult(s: NardeState) {
  if (s.outcome === "playing") return null;
  const winner = s.outcome === "won" ? 0 : 1;
  return { winner, mars: s.off[1 - winner] === 0 };
}
const die = (random: () => number) => 1 + Math.floor(random() * 6);
export const nardePoint = (player: number, progress: number) =>
  (progress + player * 12) % 24;
function starter(random: () => number): [number, number] {
  for (let i = 0; i < 20; i++) {
    const a = die(random),
      b = die(random);
    if (a !== b) return [a, b];
  }
  return [6, 1];
}
export function newNarde(
  difficulty: NardeLevel = "easy",
  random = Math.random,
  bot = true,
): NardeState {
  const opening = starter(random);
  const s: NardeState = {
    men: [Array(24).fill(0), Array(24).fill(0)],
    off: [0, 0],
    turn: opening[0] > opening[1] ? 0 : 1,
    dice: [],
    roll: [],
    headUsed: 0,
    headLimit: 1,
    turns: [0, 0],
    opening,
    difficulty,
    outcome: "playing",
    score: 0,
    moves: 0,
    lastBot: [],
    passed: false,
  };
  s.men[0][0] = s.men[1][0] = 15;
  if (bot && s.turn === 1) botTurn(s, random);
  return s;
}
function wallAllowed(s: NardeState, player: number) {
  const own = s.men[player],
    enemy = s.men[1 - player];
  for (let start = 0; start < 24; start++) {
    if (
      !Array.from({ length: 6 }, (_, j) => own[(start + j) % 24]).every(Boolean)
    )
      continue;
    const endOnEnemyPath =
      (nardePoint(player, (start + 5) % 24) - (1 - player) * 12 + 24) % 24;
    if (
      !enemy.some((count, p) => count > 0 && p > endOnEnemyPath) &&
      s.off[1 - player] === 0
    )
      return false;
  }
  return true;
}
function singleMoves(s: NardeState, value: number): NardeMove[] {
  const p = s.turn,
    own = s.men[p],
    enemy = s.men[1 - p];
  const home = own.slice(0, 18).every((n) => n === 0);
  const choices: NardeMove[] = [];
  for (let from = 0; from < 24; from++) {
    if (!own[from] || (from === 0 && s.headUsed >= s.headLimit)) continue;
    const to = from + value;
    if (to >= 24) {
      if (!home || (to > 24 && own.slice(18, from).some(Boolean))) continue;
    } else if (enemy[(to + 12) % 24]) continue;
    const trial = clone(s);
    trial.men[p][from]--;
    if (to < 24) trial.men[p][to]++;
    else trial.off[p]++;
    if (wallAllowed(trial, p)) choices.push({ from, die: value });
  }
  return choices;
}
function clone(s: NardeState): NardeState {
  return JSON.parse(JSON.stringify(s));
}
function apply(s: NardeState, m: NardeMove) {
  const p = s.turn;
  s.men[p][m.from]--;
  if (m.from + m.die < 24) s.men[p][m.from + m.die]++;
  else s.off[p]++;
  if (m.from === 0) s.headUsed++;
  s.dice.splice(s.dice.indexOf(m.die), 1);
  s.moves++;
  if (s.off[p] === 15) {
    s.outcome = p === 0 ? "won" : "lost";
    s.score = p === 0 ? 100 : 0;
  }
}
// Enumerate complete turns before offering a first move: a tempting move may waste a die.
export function nardeSequences(s: NardeState): NardeMove[][] {
  if (s.outcome !== "playing" || !s.dice.length) return [];
  const memo = new Map<string, NardeMove[][]>();
  function visit(state: NardeState): NardeMove[][] {
    if (!state.dice.length || state.outcome !== "playing") return [[]];
    const key =
      state.men[state.turn].join(",") +
      ":" +
      state.dice.join(",") +
      ":" +
      state.headUsed;
    const cached = memo.get(key);
    if (cached) return cached;
    let results: NardeMove[][] = [];
    for (const value of new Set(state.dice))
      for (const m of singleMoves(state, value)) {
        const next = clone(state);
        apply(next, m);
        for (const tail of visit(next)) results.push([m, ...tail]);
      }
    if (!results.length) results = [[]];
    const max = Math.max(...results.map((r) => r.length));
    results = results.filter((r) => r.length === max);
    // Keeping one continuation per first move controls equivalent double permutations.
    const unique = new Map<string, NardeMove[]>();
    for (const r of results) {
      const k = r.length ? `${r[0].from}/${r[0].die}` : "pass";
      if (!unique.has(k)) unique.set(k, r);
    }
    const answer = [...unique.values()];
    memo.set(key, answer);
    return answer;
  }
  let all = visit(s);
  const max = Math.max(...all.map((r) => r.length));
  all = all.filter((r) => r.length === max);
  if (max === 1 && new Set(s.dice).size > 1) {
    const high = Math.max(...all.map((r) => r[0].die));
    all = all.filter((r) => r[0].die === high);
  }
  return all.filter((r) => r.length);
}
export function nardeLegal(s: NardeState): NardeMove[] {
  const unique = new Map<string, NardeMove>();
  for (const r of nardeSequences(s))
    unique.set(`${r[0].from}/${r[0].die}`, r[0]);
  return [...unique.values()];
}
// Follow one checker through legal prefixes. Each intermediate landing and the
// full-turn dice obligation still apply, including either legal dice order.
export function nardePaths(s: NardeState, from: number): NardeMove[][] {
  if (!Number.isInteger(from) || from < 0 || from > 23) return [];
  const results: NardeMove[][] = [];
  function visit(state: NardeState, at: number, path: NardeMove[]) {
    for (const m of nardeLegal(state).filter((m) => m.from === at)) {
      const next = clone(state),
        steps = [...path, m];
      apply(next, m);
      results.push(steps);
      if (next.outcome === "playing" && at + m.die < 24 && steps.length < 4)
        visit(next, at + m.die, steps);
    }
  }
  visit(s, from, []);
  return results;
}
function roll(s: NardeState, random: () => number) {
  s.rollId = (s.rollId || 0) + 1;
  s.rolledBy = s.turn;
  s.history = [];
  s.awaitingEnd = false;
  const a = die(random),
    b = die(random);
  s.roll = [a, b];
  s.dice = a === b ? [a, a, a, a] : [a, b];
  s.headUsed = 0;
  s.headLimit =
    s.turns[s.turn] === 0 && a === b && [3, 4, 6].includes(a) ? 2 : 1;
  s.passed = false;
}
function end(s: NardeState) {
  s.history = [];
  s.awaitingEnd = false;
  s.turns[s.turn]++;
  s.turn = s.turn === 0 ? 1 : 0;
  s.dice = [];
  s.headUsed = 0;
}
function botTurn(s: NardeState, random: () => number) {
  roll(s, random);
  const sequences = nardeSequences(s);
  let path = sequences[Math.floor(random() * sequences.length)] || [];
  if (s.difficulty !== "easy" && sequences.length) {
    const evaluate = (r: NardeMove[]) => {
      const b = clone(s);
      r.forEach((m) => apply(b, m));
      const own = b.men[1];
      return (
        b.off[1] * 150 +
        own.reduce((v, n, p) => v + n * p, 0) +
        (s.difficulty === "hard"
          ? (15 - own[0]) * 7 +
            own.filter((n) => n > 0).length * 3 +
            own.slice(12, 18).filter(Boolean).length * 5
          : 0)
      );
    };
    path = sequences.reduce((best, r) =>
      evaluate(r) > evaluate(best) ? r : best,
    );
  }
  for (const m of path) apply(s, m);
  s.lastBot = path;
  s.passed = !path.length;
  if (s.outcome === "playing") end(s);
}
export function moveNarde(
  s: NardeState,
  input: Record<string, unknown>,
  random = Math.random,
  bot = true,
): NardeState | null {
  if (s.outcome !== "playing" || (bot && s.turn !== 0)) return null;
  const next = clone(s);
  next.lastBot = [];
  delete next.lastMove;
  if (input.kind === "undo") {
    const previous = next.history?.pop();
    if (!previous) return null;
    Object.assign(next, previous);
    next.awaitingEnd = false;
    return next;
  }
  if (input.kind === "end") {
    if (!next.awaitingEnd) return null;
    end(next);
    if (bot) botTurn(next, random);
    return next;
  }
  if (next.awaitingEnd) return null;
  if (input.kind === "roll") {
    if (next.dice.length) return null;
    roll(next, random);
    if (!nardeLegal(next).length) {
      next.passed = true;
      end(next);
      if (bot) botTurn(next, random);
    }
    return next;
  }
  const before = {
    men: clone(next).men,
    off: [...next.off] as [number, number],
    dice: [...next.dice],
    headUsed: next.headUsed,
    moves: next.moves,
  };
  if (input.kind === "slide") {
    if (
      !Number.isInteger(input.from) ||
      !Number.isInteger(input.to) ||
      Number(input.to) < 1 ||
      Number(input.to) > 24
    )
      return null;
    const path = nardePaths(next, Number(input.from)).find((steps) => {
      const last = steps.at(-1)!;
      return Math.min(24, last.from + last.die) === input.to;
    });
    if (!path) return null;
    next.lastMove = {
      player: next.turn,
      from: Number(input.from),
      to: Number(input.to),
    };
    for (const m of path) apply(next, m);
  } else {
    const legal = nardeLegal(next).find(
      (m) => m.from === input.from && m.die === input.die,
    );
    if (input.kind !== "move" || !legal) return null;
    next.lastMove = {
      player: next.turn,
      from: legal.from,
      to: Math.min(24, legal.from + legal.die),
    };
    apply(next, legal);
  }
  if (
    next.outcome === "playing" &&
    (!next.dice.length || !nardeLegal(next).length)
  ) {
    next.awaitingEnd = true;
  }
  next.history = [...(next.history || []), before].slice(-4);
  return next;
}
