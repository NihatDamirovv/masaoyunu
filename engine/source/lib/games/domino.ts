export type DominoTile = { id: number; a: number; b: number };
export const dominoTiles: DominoTile[] = Array.from({ length: 7 }, (_, a) =>
  Array.from({ length: 7 - a }, (_, n) => ({ a, b: a + n })),
)
  .flat()
  .map((t, id) => ({ ...t, id }));
export type DominoState = {
  hand: number[];
  enemy: number[];
  stock: number[];
  chain: DominoTile[];
  difficulty: "easy" | "medium" | "hard";
  passes: number;
  moves: number;
  score: number;
  outcome: "playing" | "won" | "lost" | "draw";
  botPlayed: number | null;
  botDrawn: number;
};
export type DominoView = Omit<DominoState, "enemy" | "stock"> & {
  enemyCount: number;
  stockCount: number;
  enemy?: number[];
};
export const dominoPips = (hand: number[]) =>
  hand.reduce((n, id) => n + dominoTiles[id].a + dominoTiles[id].b, 0);
export function newDomino(
  difficulty: DominoState["difficulty"] = "easy",
  random = Math.random,
): DominoState {
  const tiles = dominoTiles.map((t) => t.id);
  for (let i = 27; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [tiles[i], tiles[j]] = [tiles[j], tiles[i]];
  }
  return {
    hand: tiles.slice(0, 7),
    enemy: tiles.slice(7, 14),
    stock: tiles.slice(14),
    chain: [],
    difficulty,
    passes: 0,
    moves: 0,
    score: 0,
    outcome: "playing",
    botPlayed: null,
    botDrawn: 0,
  };
}
export function dominoSides(
  chain: DominoTile[],
  id: number,
): ("left" | "right")[] {
  const tile = dominoTiles[id];
  if (!tile) return [];
  if (!chain.length) return ["right"];
  const left = chain[0].a,
    right = chain.at(-1)!.b;
  return [
    ...(tile.a === left || tile.b === left ? ["left" as const] : []),
    ...(tile.a === right || tile.b === right ? ["right" as const] : []),
  ];
}
export function dominoChoices(hand: number[], chain: DominoTile[]) {
  return hand.flatMap((id) =>
    dominoSides(chain, id).map((side) => ({ id, side })),
  );
}
function place(
  s: DominoState,
  hand: number[],
  id: number,
  side: "left" | "right",
) {
  const tile = { ...dominoTiles[id] };
  if (s.chain.length) {
    if (
      (side === "left" && tile.b !== s.chain[0].a) ||
      (side === "right" && tile.a !== s.chain.at(-1)!.b)
    )
      [tile.a, tile.b] = [tile.b, tile.a];
  }
  if (side === "left") s.chain.unshift(tile);
  else s.chain.push(tile);
  hand.splice(hand.indexOf(id), 1);
  s.passes = 0;
  s.moves++;
}
function finish(s: DominoState, winner: "won" | "lost" | "draw") {
  s.outcome = winner;
  s.score = winner === "won" ? 100 : 0;
}
function blocked(s: DominoState) {
  if (s.passes >= 2) {
    const own = dominoPips(s.hand),
      enemy = dominoPips(s.enemy);
    finish(s, own < enemy ? "won" : own > enemy ? "lost" : "draw");
  }
}
// The bot receives only its own hand and the public chain, never the stock or player hand.
export function dominoBot(
  hand: number[],
  chain: DominoTile[],
  difficulty: DominoState["difficulty"],
  random = Math.random,
) {
  const choices = dominoChoices(hand, chain);
  if (!choices.length) return null;
  if (difficulty === "easy")
    return choices[Math.floor(random() * choices.length)];
  const frequency = Array(7).fill(0);
  for (const id of hand) {
    frequency[dominoTiles[id].a]++;
    frequency[dominoTiles[id].b]++;
  }
  const score = (choice: (typeof choices)[number]) => {
    const t = dominoTiles[choice.id];
    return (
      t.a +
      t.b +
      (difficulty === "hard"
        ? (frequency[t.a] + frequency[t.b]) * 2 + (t.a === t.b ? 3 : 0)
        : 0)
    );
  };
  return choices.reduce((best, c) => (score(c) > score(best) ? c : best));
}
function reply(s: DominoState, random: () => number) {
  let choice = dominoBot(s.enemy, s.chain, s.difficulty, random);
  while (!choice && s.stock.length > 2) {
    s.enemy.push(s.stock.pop()!);
    s.botDrawn++;
    choice = dominoBot(s.enemy, s.chain, s.difficulty, random);
  }
  if (choice) {
    place(s, s.enemy, choice.id, choice.side);
    s.botPlayed = choice.id;
    if (!s.enemy.length) finish(s, "lost");
  } else {
    s.passes++;
    s.moves++;
    blocked(s);
  }
}
export function moveDomino(
  s: DominoState,
  input: Record<string, unknown>,
  random = Math.random,
): DominoState | null {
  if (s.outcome !== "playing") return null;
  const next: DominoState = JSON.parse(JSON.stringify(s));
  next.botPlayed = null;
  next.botDrawn = 0;
  if (input.kind === "play") {
    const id = input.tile,
      side = input.side;
    if (
      !Number.isInteger(id) ||
      !next.hand.includes(Number(id)) ||
      (side !== "left" && side !== "right") ||
      !dominoSides(next.chain, Number(id)).includes(side)
    )
      return null;
    place(next, next.hand, Number(id), side);
    if (!next.hand.length) {
      finish(next, "won");
      return next;
    }
  } else if (input.kind === "draw") {
    if (dominoChoices(next.hand, next.chain).length) return null;
    while (
      next.stock.length > 2 &&
      !dominoChoices(next.hand, next.chain).length
    )
      next.hand.push(next.stock.pop()!);
    if (dominoChoices(next.hand, next.chain).length) {
      next.moves++;
      return next;
    }
    next.passes++;
    next.moves++;
    blocked(next);
    if (next.outcome !== "playing") return next;
  } else return null;
  reply(next, random);
  return next;
}
export function dominoView(s: DominoState): DominoView {
  const { enemy, stock, ...visible } = s;
  return {
    ...visible,
    enemyCount: enemy.length,
    stockCount: stock.length,
    ...(s.outcome !== "playing" ? { enemy: [...enemy] } : {}),
  };
}
