export type SolCard = { id: number; up: boolean };
export type SolitaireState = {
  stock: number[];
  waste: number[];
  tableau: SolCard[][];
  foundations: number[][];
  difficulty: "easy" | "medium" | "hard";
  passes: number;
  moves: number;
  score: number;
  outcome: "playing" | "won";
};
export const rank = (id: number) => (id % 13) + 1;
export const suit = (id: number) => Math.floor(id / 13);
export const red = (id: number) => [1, 2].includes(suit(id));
export function newSolitaire(
  difficulty: SolitaireState["difficulty"] = "easy",
  random = Math.random,
): SolitaireState {
  const deck = Array.from({ length: 52 }, (_, i) => i);
  for (let i = 51; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const tableau = Array.from({ length: 7 }, (_, n) =>
    Array.from({ length: n + 1 }, (_, k) => ({ id: deck.pop()!, up: k === n })),
  );
  return {
    stock: deck,
    waste: [],
    tableau,
    foundations: [[], [], [], []],
    difficulty,
    passes: 0,
    moves: 0,
    score: 0,
    outcome: "playing",
  };
}
const pileIndex = (v: unknown, prefix: string, max: number) =>
  typeof v === "string" && new RegExp("^" + prefix + "[0-" + max + "]$").test(v)
    ? Number(v[1])
    : -1;

export function solitaireCards(
  s: SolitaireState,
  from: unknown,
  index?: unknown,
): number[] {
  if (from === "waste") return s.waste.slice(-1);
  const foundation = pileIndex(from, "f", 3);
  if (foundation >= 0) return s.foundations[foundation].slice(-1);
  const column = pileIndex(from, "t", 6);
  if (column < 0 || !Number.isInteger(index) || Number(index) < 0) return [];
  const cards = s.tableau[column].slice(Number(index));
  if (
    !cards.every(
      (card, i) =>
        card.up &&
        (i === 0 ||
          (rank(cards[i - 1].id) === rank(card.id) + 1 &&
            red(cards[i - 1].id) !== red(card.id))),
    )
  )
    return [];
  return cards.map((card) => card.id);
}

export function canMoveSolitaire(
  s: SolitaireState,
  from: unknown,
  to: unknown,
  index?: unknown,
) {
  if (s.outcome !== "playing" || from === to) return false;
  const cards = solitaireCards(s, from, index);
  if (!cards.length) return false;
  const first = cards[0];
  const foundation = pileIndex(to, "f", 3);
  if (foundation >= 0) {
    const pile = s.foundations[foundation];
    return (
      cards.length === 1 &&
      rank(first) === pile.length + 1 &&
      (!pile.length || suit(first) === suit(pile[0]))
    );
  }
  const column = pileIndex(to, "t", 6);
  if (column < 0) return false;
  const last = s.tableau[column].at(-1);
  return last
    ? last.up &&
        rank(last.id) === rank(first) + 1 &&
        red(last.id) !== red(first)
    : rank(first) === 13;
}
export function moveSolitaire(
  s: SolitaireState,
  input: Record<string, unknown>,
): SolitaireState | null {
  if (s.outcome !== "playing") return null;
  const next: SolitaireState = JSON.parse(JSON.stringify(s));
  if (input.kind === "draw") {
    if (next.stock.length) {
      for (
        let n = 0;
        n < (s.difficulty === "easy" ? 1 : 3) && next.stock.length;
        n++
      )
        next.waste.push(next.stock.pop()!);
    } else if (next.waste.length && (s.difficulty !== "hard" || s.passes < 2)) {
      next.stock = next.waste.reverse();
      next.waste = [];
      next.passes++;
    } else return null;
  } else if (input.kind === "move") {
    if (!canMoveSolitaire(s, input.from, input.to, input.index)) return null;
    const fromTable = pileIndex(input.from, "t", 6),
      fromFoundation = pileIndex(input.from, "f", 3),
      toTable = pileIndex(input.to, "t", 6),
      toFoundation = pileIndex(input.to, "f", 3);
    const cards = solitaireCards(s, input.from, input.index);
    if (toFoundation >= 0) {
      next.foundations[toFoundation].push(cards[0]);
    } else if (toTable >= 0) {
      next.tableau[toTable].push(...cards.map((id) => ({ id, up: true })));
    }
    if (input.from === "waste") next.waste.pop();
    else if (fromFoundation >= 0) next.foundations[fromFoundation].pop();
    else {
      next.tableau[fromTable].splice(Number(input.index));
      const last = next.tableau[fromTable].at(-1);
      if (last) last.up = true;
    }
  } else return null;
  next.moves++;
  next.score = next.foundations.reduce((n, p) => n + p.length, 0);
  if (next.score === 52) {
    next.outcome = "won";
    next.score = 100;
  }
  return next;
}
export function solitaireView(s: SolitaireState) {
  return {
    ...s,
    stock: s.stock.map(() => -1),
    tableau: s.tableau.map((p) =>
      p.map((c) => (c.up ? c : { id: -1, up: false })),
    ),
  };
}
