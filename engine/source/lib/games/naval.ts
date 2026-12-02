export type NavalDifficulty = "easy" | "medium" | "hard";
export type Shot = { index: number; hit: boolean };
export const navalSize = 10;
export const fleetLengths = [5, 4, 3, 3, 2];
const legacyFleet = [3, 2, 2];
export type NavalState = {
  size?: number;
  own: number[][];
  enemy: number[][];
  shots: Shot[];
  botShots: Shot[];
  difficulty: NavalDifficulty;
  phase: "setup" | "playing" | "finished";
  score: number;
  outcome: "playing" | "won" | "lost";
};
export type NavalView = Omit<NavalState, "enemy"> & {
  sunk: number[][];
  revealed?: number[][];
};
export type NavalInput = {
  index?: unknown;
  vertical?: unknown;
  auto?: unknown;
  length?: unknown;
};
export const navyLengths = (size: number) =>
  size === 6 ? legacyFleet : fleetLengths;

export function shipCells(
  index: unknown,
  length: number,
  vertical: boolean,
  size = navalSize,
): number[] | null {
  if (
    !Number.isInteger(index) ||
    Number(index) < 0 ||
    Number(index) >= size * size ||
    !Number.isInteger(length) ||
    length < 1
  )
    return null;
  const start = Number(index);
  if (
    vertical
      ? Math.floor(start / size) + length > size
      : (start % size) + length > size
  )
    return null;
  return Array.from({ length }, (_, i) => start + i * (vertical ? size : 1));
}

export function fleetRemaining(ships: number[][], size = navalSize) {
  const remaining = [...navyLengths(size)];
  for (const ship of ships) {
    const at = remaining.indexOf(ship.length);
    if (at >= 0) remaining.splice(at, 1);
  }
  return remaining;
}

export function placeShip(
  ships: number[][],
  input: NavalInput,
  size = navalSize,
  random = Math.random,
) {
  if (input.auto === true) return randomFleet(random, size);
  if (typeof input.vertical !== "boolean") return null;
  const remaining = fleetRemaining(ships, size);
  const length =
    input.length === undefined ? remaining[0] : Number(input.length);
  if (
    !remaining.includes(length) ||
    (input.length !== undefined && typeof input.length !== "number")
  )
    return null;
  const cells = shipCells(input.index, length, input.vertical, size);
  return cells &&
    !cells.some((cell) => ships.some((ship) => ship.includes(cell)))
    ? [...ships, cells]
    : null;
}

export function randomFleet(random = Math.random, size = navalSize) {
  const ships: number[][] = [];
  const count = size * size;
  for (const length of navyLengths(size)) {
    const choices = Array.from({ length: count * 2 }, (_, i) =>
      shipCells(i % count, length, i >= count, size),
    ).filter(
      (s): s is number[] =>
        !!s && !s.some((cell) => ships.some((ship) => ship.includes(cell))),
    );
    ships.push(choices[Math.floor(random() * choices.length)]);
  }
  return ships;
}

export function newNaval(
  difficulty: NavalDifficulty = "easy",
  random = Math.random,
): NavalState {
  return {
    size: navalSize,
    own: [],
    enemy: randomFleet(random),
    shots: [],
    botShots: [],
    difficulty,
    phase: "setup",
    score: 0,
    outcome: "playing",
  };
}
export const sunkShips = (fleet: number[][], shots: Shot[]) =>
  fleet.filter((ship) =>
    ship.every((i) => shots.some((shot) => shot.index === i && shot.hit)),
  );

export function navalView(s: NavalState): NavalView {
  const { enemy, ...view } = s;
  return {
    ...view,
    size: s.size ?? 6,
    sunk: sunkShips(enemy, s.shots),
    ...(s.outcome !== "playing" ? { revealed: enemy } : {}),
  };
}

export function botTarget(
  shots: Shot[],
  sunk: number[][],
  difficulty: NavalDifficulty,
  random = Math.random,
  size = navalSize,
) {
  const count = size * size;
  const fired = new Map(shots.map((s) => [s.index, s.hit]));
  const available = Array.from({ length: count }, (_, i) => i).filter(
    (i) => !fired.has(i),
  );
  if (!available.length) return null;
  if (difficulty === "easy")
    return available[Math.floor(random() * available.length)];
  const done = new Set(sunk.flat());
  const hits = shots
    .filter((s) => s.hit && !done.has(s.index))
    .map((s) => s.index);
  const adjacent = available.filter((i) =>
    hits.some(
      (h) =>
        Math.abs(i - h) === size ||
        (Math.floor(i / size) === Math.floor(h / size) &&
          Math.abs(i - h) === 1),
    ),
  );
  const candidates = adjacent.length ? adjacent : available;
  if (difficulty === "medium")
    return candidates[Math.floor(random() * candidates.length)];

  const scores = Array(count).fill(0);
  for (const length of fleetRemaining(sunk, size))
    for (let i = 0; i < count * 2; i++) {
      const cells = shipCells(i % count, length, i >= count, size);
      if (
        !cells ||
        cells.some((cell) => done.has(cell) || fired.get(cell) === false)
      )
        continue;
      const coveredHits = cells.filter((cell) => hits.includes(cell)).length;
      for (const cell of cells)
        if (!fired.has(cell))
          scores[cell] += coveredHits ? 22 * coveredHits ** 3 : 1;
    }
  const max = Math.max(...candidates.map((i) => scores[i]));
  const best = candidates.filter((i) => scores[i] === max);
  return best[Math.floor(random() * best.length)];
}

export function takeShot(
  fleet: number[][],
  shots: Shot[],
  index: unknown,
  size = navalSize,
): Shot[] | null {
  if (
    !Number.isInteger(index) ||
    Number(index) < 0 ||
    Number(index) >= size * size ||
    shots.some((s) => s.index === index)
  )
    return null;
  const cell = Number(index);
  return [
    ...shots,
    { index: cell, hit: fleet.some((ship) => ship.includes(cell)) },
  ];
}

export function moveNaval(
  s: NavalState,
  input: NavalInput,
  random = Math.random,
): NavalState | null {
  if (s.outcome !== "playing") return null;
  const size = s.size ?? 6;
  if (s.phase === "setup") {
    const own = placeShip(s.own, input, size, random);
    return own
      ? {
          ...s,
          own,
          phase: fleetRemaining(own, size).length ? "setup" : "playing",
        }
      : null;
  }
  if (input.auto !== undefined || input.length !== undefined) return null;
  const shots = takeShot(s.enemy, s.shots, input.index, size);
  if (!shots) return null;
  if (sunkShips(s.enemy, shots).length === s.enemy.length)
    return { ...s, shots, score: 100, phase: "finished", outcome: "won" };
  const target = botTarget(
    s.botShots,
    sunkShips(s.own, s.botShots),
    s.difficulty,
    random,
    size,
  );
  const botShots = takeShot(s.own, s.botShots, target, size);
  if (!botShots) return null;
  const lost = sunkShips(s.own, botShots).length === s.own.length;
  return {
    ...s,
    shots,
    botShots,
    phase: lost ? "finished" : "playing",
    outcome: lost ? "lost" : "playing",
  };
}
