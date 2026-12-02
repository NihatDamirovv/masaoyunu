type MoveSquares = readonly [from: number, to: number];
export type BoardLastMoves = Partial<Record<"white" | "black", MoveSquares>>;

export function boardMoveClasses(
  moves: BoardLastMoves | undefined,
  square: number,
) {
  const white = moves?.white?.includes(square);
  const black = moves?.black?.includes(square);
  const origin = moves?.white?.[0] === square || moves?.black?.[0] === square;
  const destination =
    moves?.white?.[1] === square || moves?.black?.[1] === square;
  return [
    white && "last-white",
    black && "last-black",
    origin && "last-from",
    destination && "last-to",
  ]
    .filter(Boolean)
    .join(" ");
}
