export type SlideDifficulty = "easy" | "medium" | "hard";
export type SlideState = {
  tiles: number[];
  size: number;
  difficulty: SlideDifficulty;
  photo?: number;
  moves: number;
  score: number;
  outcome: "playing" | "won";
};
export const slidePhotos = [
  "./images/sliding/alpine-lake.webp",
  "./images/sliding/stone-lane.webp",
  "./images/sliding/lighthouse.webp",
] as const;

export function slideTravel(
  from: number,
  blank: number,
  size: number,
  dx: number,
  dy: number,
  width: number,
) {
  const column = (blank % size) - (from % size);
  const row = Math.floor(blank / size) - Math.floor(from / size);
  if (Math.abs(column) + Math.abs(row) !== 1 || width <= 0)
    return { x: 0, y: 0, commit: false };
  const toward = column * dx + row * dy;
  const sideways = column ? Math.abs(dy) : Math.abs(dx);
  const travel = Math.max(0, Math.min(1, toward / width));
  return {
    x: column * travel,
    y: row * travel,
    commit: travel >= 0.33 && sideways < width * 0.66,
  };
}
export function slideNeighbors(blank: number, size: number) {
  return [
    blank % size > 0 ? blank - 1 : -1,
    blank % size < size - 1 ? blank + 1 : -1,
    blank >= size ? blank - size : -1,
    blank < size * (size - 1) ? blank + size : -1,
  ].filter((i) => i >= 0);
}
export function slideSolved(tiles: number[]) {
  return tiles.every((n, i) => n === (i + 1) % tiles.length);
}
export function moveSlide(s: SlideState, index: unknown): SlideState | null {
  const blank = s.tiles.indexOf(0);
  if (
    s.outcome !== "playing" ||
    !Number.isInteger(index) ||
    !slideNeighbors(blank, s.size).includes(Number(index))
  )
    return null;
  const tiles = [...s.tiles];
  [tiles[blank], tiles[Number(index)]] = [tiles[Number(index)], tiles[blank]];
  const won = slideSolved(tiles);
  return {
    ...s,
    tiles,
    moves: s.moves + 1,
    score: won ? 100 : 0,
    outcome: won ? "won" : "playing",
  };
}
export function newSlide(
  difficulty: SlideDifficulty = "easy",
  random = Math.random,
): SlideState {
  const size = { easy: 3, medium: 4, hard: 5 }[difficulty],
    tiles = Array.from(
      { length: size * size },
      (_, i) => (i + 1) % (size * size),
    );
  let blank = tiles.length - 1,
    previous = -1;
  for (let n = 0; n < { easy: 60, medium: 160, hard: 320 }[difficulty]; n++) {
    const options = slideNeighbors(blank, size).filter((i) => i !== previous);
    const next = options[Math.floor(random() * options.length)];
    [tiles[blank], tiles[next]] = [tiles[next], tiles[blank]];
    previous = blank;
    blank = next;
  }
  if (slideSolved(tiles)) {
    const next = slideNeighbors(blank, size)[0];
    [tiles[blank], tiles[next]] = [tiles[next], tiles[blank]];
  }
  return {
    tiles,
    size,
    difficulty,
    photo: Math.floor(random() * slidePhotos.length),
    moves: 0,
    score: 0,
    outcome: "playing",
  };
}
