import { dominoTiles, type DominoTile } from "./domino";
export type DominoVariant = "101" | "telefon";
export type Match = {
  variant: DominoVariant;
  hands: number[][];
  stock: number[];
  chain: DominoTile[];
  arms: [DominoTile[], DominoTile[]];
  spinner: number | null;
  turn: number;
  scores: number[];
  pending: number[];
  opened: boolean[];
  bank: number;
  round: number;
  phase: "play" | "round" | "finished";
  winner: number | null;
  passes: number;
  lastPlayer: number;
  lastPlaced?: number[];
  forced: number | null;
  nextStarter: number;
};
export const team = (s: Match, p: number) => (s.hands.length === 4 ? p % 2 : p);
export const handPoints = (h: number[]) =>
  h.reduce(
    (v, id) => v + (id === 0 ? 10 : dominoTiles[id].a + dominoTiles[id].b),
    0,
  );
function deal(s: Match, random: () => number, first: boolean) {
  for (let attempt = 0; attempt < 10000; attempt++) {
    const deck = dominoTiles.map((t) => t.id);
    for (let i = 27; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    s.hands = s.hands.map((_, p) => deck.slice(p * 7, p * 7 + 7));
    s.stock = deck.slice(s.hands.length * 7);
    if (
      s.variant === "101" &&
      s.hands.some((h) => {
        if (
          h.filter((id) => dominoTiles[id].a === dominoTiles[id].b).length >= 5
        )
          return true;
        return Array.from({ length: 7 }, (_, n) => n).some((n) => {
          const count = h.filter((id) => {
            const t = dominoTiles[id];
            return t.a === n || t.b === n;
          }).length;
          const double = h.some(
            (id) => dominoTiles[id].a === n && dominoTiles[id].b === n,
          );
          return count >= (double ? 6 : 5);
        });
      })
    )
      continue;
    s.forced = null;
    s.turn = s.nextStarter;
    if (first) {
      const priorities = [
        ...(s.variant === "telefon"
          ? [dominoTiles.find((t) => t.a === 2 && t.b === 3)!.id]
          : []),
        ...Array.from(
          { length: 6 },
          (_, i) => dominoTiles.find((t) => t.a === i + 1 && t.b === i + 1)!.id,
        ),
        0,
      ];
      s.forced =
        priorities.find((id) => s.hands.some((h) => h.includes(id))) ??
        s.hands[0][0];
      s.turn = s.hands.findIndex((h) => h.includes(s.forced!));
    }
    if (
      s.variant === "101" &&
      first &&
      s.hands.length === 4 &&
      s.forced !== null
    ) {
      const n = dominoTiles[s.forced].a;
      if (
        !s.hands.some(
          (h, p) =>
            team(s, p) !== team(s, s.turn) &&
            h.some((id) => dominoTiles[id].a === n || dominoTiles[id].b === n),
        )
      )
        continue;
    }
    s.chain = [];
    s.lastPlaced = [];
    s.arms = [[], []];
    s.spinner = null;
    s.phase = "play";
    s.passes = 0;
    s.lastPlayer = s.turn;
    return;
  }
  throw Error("Domino deal failed");
}
export function newMatch(
  variant: DominoVariant,
  count: number,
  random = Math.random,
): Match {
  if (![2, 3, 4].includes(count) || !["101", "telefon"].includes(variant))
    throw Error("Invalid domino settings");
  const n = count === 4 ? 2 : count;
  const s: Match = {
    variant,
    hands: Array.from({ length: count }, () => []),
    stock: [],
    chain: [],
    arms: [[], []],
    spinner: null,
    turn: 0,
    scores: Array(n).fill(0),
    pending: Array(n).fill(0),
    opened: Array(n).fill(false),
    bank: 0,
    round: 1,
    phase: "play",
    winner: null,
    passes: 0,
    lastPlayer: 0,
    forced: null,
    nextStarter: 0,
  };
  deal(s, random, true);
  return s;
}
export function ends(
  s: Pick<Match, "chain" | "spinner" | "arms">,
): { side: number; pip: number; value: number }[] {
  if (!s.chain.length) return [];
  const a = s.chain[0],
    b = s.chain.at(-1)!;
  const out = [
    { side: 0, pip: a.a, value: a.a === a.b ? a.a * 2 : a.a },
    { side: 1, pip: b.b, value: b.a === b.b ? b.b * 2 : b.b },
  ];
  if (s.chain.length === 1 && a.a === a.b) out[1].value = 0;
  if (s.spinner !== null) {
    const pip = dominoTiles[s.spinner].a;
    s.arms.forEach((arm, i) => {
      const t = arm.at(-1);
      out.push({
        side: i + 2,
        pip: t ? t.b : pip,
        value: t ? (t.a === t.b ? t.a * 2 : t.b) : 0,
      });
    });
  }
  return out;
}
export function choices(s: Match, p = s.turn) {
  return handChoices(s, s.hands[p]);
}
export function handChoices(
  s: Pick<Match, "phase" | "chain" | "arms" | "spinner" | "forced">,
  hand: number[],
) {
  if (s.phase !== "play") return [];
  return hand.flatMap((id) => {
    if (!s.chain.length)
      return s.forced !== null && id !== s.forced ? [] : [{ id, side: 1 }];
    const t = dominoTiles[id];
    return ends(s)
      .filter((e) => e.pip === t.a || e.pip === t.b)
      .map((e) => ({ id, side: e.side }));
  });
}
function put(s: Match, id: number, side: number) {
  const tile = { ...dominoTiles[id] };
  if (s.chain.length) {
    const pip = ends(s).find((e) => e.side === side)!.pip;
    if ((side === 0 ? tile.b : tile.a) !== pip)
      [tile.a, tile.b] = [tile.b, tile.a];
  }
  if (side === 0) s.chain.unshift(tile);
  else if (side === 1) s.chain.push(tile);
  else s.arms[side - 2].push(tile);
  s.hands[s.turn].splice(s.hands[s.turn].indexOf(id), 1);
  if (s.variant === "telefon" && s.spinner === null) {
    const t = s.chain.slice(1, -1).find((t) => t.a === t.b);
    if (t) s.spinner = t.id;
  }
}
export function matchBot(
  s: Match,
  difficulty: "easy" | "medium" | "hard",
  random = Math.random,
) {
  const options = choices(s);
  if (difficulty === "easy" || options.length < 2)
    return options[Math.floor(random() * options.length)];
  const hand = s.hands[s.turn];
  function rating(move: (typeof options)[number]) {
    const { a, b } = dominoTiles[move.id];
    if (difficulty === "medium") return a + b;
    // Only this player's hand and the visible layout enter the evaluation.
    const preview: Match = {
      ...s,
      chain: [...s.chain],
      arms: [[...s.arms[0]], [...s.arms[1]]],
      hands: Array.from({ length: s.hands.length }, (_, player) =>
        player === s.turn ? [...hand] : [],
      ),
    };
    put(preview, move.id, move.side);
    const open = ends(preview);
    const pips = open.reduce((sum, e) => sum + e.value, 0);
    const points =
      s.variant === "telefon" && s.chain.length && pips % 5 === 0 ? pips : 0;
    const future = preview.hands[s.turn].filter(
      (id) => handChoices(preview, [id]).length,
    ).length;
    return (points === 35 ? 1000 : points * 5) + future * 3 + a + b;
  }
  return options.reduce((best, move) =>
    rating(move) > rating(best) ? move : best,
  );
}
function finishRound(s: Match, player: number | null) {
  const totals = s.scores.map((_, side) =>
    s.hands.reduce(
      (n, h, p) => n + (team(s, p) === side ? handPoints(h) : 0),
      0,
    ),
  );
  let win = player === null ? null : team(s, player);
  if (player === null) {
    const min = Math.min(...totals);
    const lowest = totals
      .map((v, i) => (v === min ? i : -1))
      .filter((i) => i >= 0);
    if (lowest.length === 1) win = lowest[0];
  }
  s.nextStarter = player ?? s.lastPlayer;
  s.phase = "round";
  if (win === null) {
    s.bank += totals.reduce((a, b) => a + b, 0);
    if (s.variant === "telefon") finishTelefon(s);
    return;
  }
  const base = totals.reduce((n, v, i) => n + (i !== win ? v : 0), 0),
    points = base + s.bank;
  s.bank = 0;
  if (s.variant === "101") {
    s.pending = s.pending.map((v, i) => (i === win ? v : 0));
    if (s.opened[win] || base >= 13) {
      s.opened[win] = true;
      s.scores[win] += points + s.pending[win];
      s.pending[win] = 0;
    } else s.pending[win] += points;
    if (s.scores[win] >= 101) {
      s.phase = "finished";
      s.winner = win;
    }
  } else {
    if (s.scores[win] < 300)
      s.scores[win] = Math.min(300, s.scores[win] + Math.ceil(points / 5) * 5);
    finishTelefon(s);
  }
}
function finishTelefon(s: Match) {
  const max = Math.max(...s.scores);
  if (max >= 365 && s.scores.filter((v) => v === max).length === 1) {
    s.winner = s.scores.indexOf(max);
    s.phase = "finished";
  }
}
export function matchMove(
  s: Match,
  p: number,
  input: Record<string, unknown>,
  random = Math.random,
): Match | null {
  if (!Number.isInteger(p) || p < 0 || p >= s.hands.length) return null;
  const n: Match = structuredClone(s);
  if (input.kind === "next") {
    if (s.phase !== "round") return null;
    n.round++;
    deal(n, random, false);
    return n;
  }
  if (s.phase !== "play" || s.turn !== p) return null;
  if (input.kind === "draw") {
    if (choices(s).length) return null;
    const reserve =
      s.hands.length === 4
        ? 0
        : s.variant === "101" && s.hands.length === 2
          ? 2
          : 1;
    const amount = s.variant === "101" && s.hands.length === 2 ? 2 : 1;
    while (n.stock.length > reserve && !choices(n).length) {
      for (let i = 0; i < amount && n.stock.length > reserve; i++)
        n.hands[p].push(n.stock.pop()!);
    }
    if (choices(n).length) return n;
    n.passes++;
    if (n.passes >= n.hands.length) {
      finishRound(n, null);
      return n;
    }
  } else if (input.kind === "play") {
    const moves = Array.isArray(input.moves)
      ? input.moves
      : [{ id: input.id, side: input.side }];
    if (!moves.length || moves.length > 4) return null;
    if (
      moves.some(
        (m) => !m || !Number.isInteger(m.id) || !Number.isInteger(m.side),
      )
    )
      return null;
    if (
      moves.length > 1 &&
      (s.variant !== "telefon" ||
        !s.chain.length ||
        new Set(moves.map((m) => m.side)).size !== moves.length ||
        moves.some(
          (m) =>
            !choices(s).some((c) => c.id === m.id && c.side === m.side) ||
            dominoTiles[m.id].a !== dominoTiles[m.id].b,
        ))
    )
      return null;
    for (const m of moves) {
      if (!choices(n).some((c) => c.id === m.id && c.side === m.side))
        return null;
      put(n, m.id, m.side);
    }
    n.lastPlaced = moves.map((move) => move.id);
    const total = ends(n).reduce((v, e) => v + e.value, 0),
      opening = !s.chain.length;
    if (moves.length > 1 && (!total || total % 5)) return null;
    if (s.variant === "telefon") {
      const side = team(n, p);
      if (opening) {
        const t = dominoTiles[moves[0].id];
        if (t.a === 5 && t.b === 5 && n.scores[side] < 300)
          n.scores[side] = Math.min(300, n.scores[side] + 10);
      } else if (total > 0 && total % 5 === 0) {
        n.scores[side] += total;
        if (total === 35) {
          n.phase = "finished";
          n.winner = side;
          return n;
        }
      }
    }
    n.forced = null;
    n.passes = 0;
    n.lastPlayer = p;
    if (!n.hands[p].length) {
      finishRound(n, p);
      return n;
    }
  } else return null;
  n.turn = (p + 1) % n.hands.length;
  return n;
}
export function matchView(s: Match, p: number) {
  const { hands, stock, ...rest } = s;
  return {
    ...rest,
    forced: s.turn === p ? s.forced : null,
    hand: [...hands[p]],
    counts: hands.map((h) => h.length),
    stockCount: stock.length,
    me: p,
  };
}
