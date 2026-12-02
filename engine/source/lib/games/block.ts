export type BlockDifficulty = "easy" | "medium" | "hard";
export const shapes: number[][][] = [
  [[0, 0]],
  [
    [0, 0],
    [0, 1],
  ],
  [
    [0, 0],
    [1, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 1],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 0],
    [1, 1],
    [1, 2],
    [2, 0],
    [2, 1],
    [2, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [3, 0],
    [4, 0],
  ],
  [
    [0, 0],
    [0, 1],
    [1, 0],
    [2, 0],
  ],
];
export type BlockState = {
  cells: number[];
  tray: (number | null)[];
  score: number;
  outcome: "playing" | "lost" | "won";
  difficulty: BlockDifficulty;
  cleared: number[];
  placed: number[];
  combo?: number;
  lines?: number;
};
const pool = (d: BlockDifficulty) =>
  d === "easy" ? 6 : d === "medium" ? 8 : shapes.length;
export function blockTray(d: BlockDifficulty, random = Math.random) {
  return Array.from({ length: 3 }, () => Math.floor(random() * pool(d)));
}
export function newBlock(
  difficulty: BlockDifficulty = "easy",
  random = Math.random,
): BlockState {
  return {
    cells: Array(64).fill(0),
    tray: blockTray(difficulty, random),
    score: 0,
    outcome: "playing",
    difficulty,
    cleared: [],
    placed: [],
    combo: 0,
    lines: 0,
  };
}
export function fits(cells: number[], shape: number, index: number) {
  return (
    Number.isInteger(index) &&
    index >= 0 &&
    index < 64 &&
    shapes[shape]?.every(
      ([r, c]) =>
        Math.floor(index / 8) + r < 8 &&
        (index % 8) + c < 8 &&
        !cells[index + r * 8 + c],
    )
  );
}
export function placeBlock(
  state: BlockState,
  piece: number,
  index: number,
  random = Math.random,
): BlockState | null {
  const shape = state.tray[piece];
  if (
    state.outcome !== "playing" ||
    !Number.isInteger(piece) ||
    piece < 0 ||
    piece > 2 ||
    shape == null ||
    !fits(state.cells, shape, index)
  )
    return null;
  const cells = [...state.cells],
    placed = shapes[shape].map(([r, c]) => index + r * 8 + c);
  placed.forEach((i) => (cells[i] = shape + 1));
  const cleared = new Set<number>();
  let lines = 0;
  for (let r = 0; r < 8; r++) {
    const row = Array.from({ length: 8 }, (_, c) => r * 8 + c);
    if (row.every((i) => cells[i])) {
      lines++;
      row.forEach((i) => cleared.add(i));
    }
  }
  for (let c = 0; c < 8; c++) {
    const col = Array.from({ length: 8 }, (_, r) => r * 8 + c);
    if (col.every((i) => cells[i])) {
      lines++;
      col.forEach((i) => cleared.add(i));
    }
  }
  cleared.forEach((i) => (cells[i] = 0));
  let tray = [...state.tray];
  tray[piece] = null;
  if (tray.every((x) => x === null)) tray = blockTray(state.difficulty, random);
  const possible = tray.some(
    (s) => s !== null && cells.some((_, i) => fits(cells, s, i)),
  );
  const combo = lines ? (state.combo ?? 0) + 1 : 0;
  return {
    ...state,
    cells,
    tray,
    score:
      state.score + placed.length + lines * (10 + 5 * Math.max(0, combo - 1)),
    outcome: possible ? "playing" : "lost",
    placed,
    cleared: [...cleared],
    combo,
    lines,
  };
}
