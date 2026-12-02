export type SudokuDifficulty = "easy" | "medium" | "hard";
export type SudokuState = {
  givens: number[];
  cells: number[];
  solution: number[];
  difficulty: SudokuDifficulty;
  score: number;
  outcome: "playing" | "won";
};
export type SudokuView = Omit<SudokuState, "solution">;
export function peers(a: number, b: number) {
  return (
    Math.floor(a / 9) === Math.floor(b / 9) ||
    a % 9 === b % 9 ||
    (Math.floor(a / 27) === Math.floor(b / 27) &&
      Math.floor((a % 9) / 3) === Math.floor((b % 9) / 3))
  );
}
export function sudokuConflicts(cells: number[]) {
  return cells.map(
    (v, i) =>
      v !== 0 && cells.some((w, j) => i !== j && w === v && peers(i, j)),
  );
}
export function solutions(input: number[], limit = 2) {
  const b = [...input];
  if (
    b.length !== 81 ||
    b.some((v) => !Number.isInteger(v) || v < 0 || v > 9) ||
    sudokuConflicts(b).some(Boolean)
  )
    return 0;
  let total = 0;
  function search() {
    let index = -1,
      best: number[] = [];
    for (let i = 0; i < 81; i++)
      if (!b[i]) {
        const options = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(
          (v) => !b.some((w, j) => w === v && peers(i, j)),
        );
        if (!options.length) return;
        if (index < 0 || options.length < best.length) {
          index = i;
          best = options;
          if (best.length === 1) break;
        }
      }
    if (index < 0) {
      total++;
      return;
    }
    for (const n of best) {
      b[index] = n;
      search();
      if (total >= limit) break;
    }
    b[index] = 0;
  }
  search();
  return total;
}
function shuffled(values: number[], random: () => number) {
  const a = [...values];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function newSudoku(
  difficulty: SudokuDifficulty = "easy",
  random = Math.random,
): SudokuState {
  const order = () =>
    shuffled([0, 1, 2], random).flatMap((g) =>
      shuffled([0, 1, 2], random).map((i) => g * 3 + i),
    );
  const rows = order(),
    cols = order(),
    digits = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9], random);
  const solution = rows.flatMap((r) =>
    cols.map((c) => digits[(r * 3 + Math.floor(r / 3) + c) % 9]),
  );
  const givens = [...solution],
    target = { easy: 40, medium: 34, hard: 28 }[difficulty];
  let remaining = 81;
  for (const i of shuffled(
    Array.from({ length: 81 }, (_, i) => i),
    random,
  )) {
    const v = givens[i];
    givens[i] = 0;
    if (solutions(givens) !== 1) givens[i] = v;
    else remaining--;
    if (remaining <= target) break;
  }
  return {
    givens,
    cells: [...givens],
    solution,
    difficulty,
    score: 0,
    outcome: "playing",
  };
}
export function sudokuView(s: SudokuState): SudokuView {
  const { solution, ...view } = s;
  return view;
}
export function enterSudoku(
  s: SudokuState,
  index: unknown,
  value: unknown,
): SudokuState | null {
  if (
    s.outcome !== "playing" ||
    !Number.isInteger(index) ||
    Number(index) < 0 ||
    Number(index) > 80 ||
    !Number.isInteger(value) ||
    Number(value) < 0 ||
    Number(value) > 9 ||
    s.givens[Number(index)] !== 0 ||
    s.cells[Number(index)] === value
  )
    return null;
  const cells = [...s.cells];
  cells[Number(index)] = Number(value);
  const won =
    cells.every((v) => v > 0) && !sudokuConflicts(cells).some(Boolean);
  return {
    ...s,
    cells,
    score: won ? 100 : 0,
    outcome: won ? "won" : "playing",
  };
}
