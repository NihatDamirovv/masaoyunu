export type Direction = "up" | "down" | "left" | "right";
export function slide(board: number[], direction: Direction) {
  const next = [...board];
  let gained = 0;
  const motions: { from: number; to: number; value: number }[] = [];
  const merges: number[] = [];
  for (let line = 0; line < 4; line++) {
    const indices = Array.from({ length: 4 }, (_, p) =>
      direction === "left"
        ? line * 4 + p
        : direction === "right"
          ? line * 4 + 3 - p
          : direction === "up"
            ? p * 4 + line
            : (3 - p) * 4 + line,
    );
    const sources = indices.filter((i) => board[i]);
    const values = sources.map((i) => board[i]);
    const merged: number[] = [];
    for (let i = 0; i < values.length; i++) {
      const destination = indices[merged.length];
      motions.push({ from: sources[i], to: destination, value: values[i] });
      if (values[i] === values[i + 1]) {
        motions.push({
          from: sources[i + 1],
          to: destination,
          value: values[i + 1],
        });
        merges.push(destination);
        merged.push(values[i] * 2);
        gained += values[i] * 2;
        i++;
      } else merged.push(values[i]);
    }
    indices.forEach((index, p) => {
      next[index] = merged[p] ?? 0;
    });
  }
  return {
    board: next,
    gained,
    motions,
    merges,
    changed: next.some((v, i) => v !== board[i]),
  };
}
export function spawnTile(board: number[], random = Math.random) {
  const empty = board.flatMap((v, i) => (v === 0 ? [i] : []));
  if (!empty.length) return board;
  const next = [...board];
  next[empty[Math.floor(random() * empty.length)]] = random() < 0.9 ? 2 : 4;
  return next;
}
export function canMove(board: number[]) {
  return (["up", "down", "left", "right"] as Direction[]).some(
    (d) => slide(board, d).changed,
  );
}
export function memoryDeck(
  random = Math.random,
  pairs = 8,
  photoCount = pairs,
) {
  const photos = Array.from({ length: photoCount }, (_, index) => index);
  if (photoCount > pairs) {
    for (let i = 0; i < pairs; i++) {
      const j = i + Math.floor(random() * (photoCount - i));
      [photos[i], photos[j]] = [photos[j], photos[i]];
    }
  }
  const deck = Array.from(
    { length: pairs * 2 },
    (_, index) => photos[index % pairs],
  );
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}
