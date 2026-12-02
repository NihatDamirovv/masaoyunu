export type OkeyFace = { color: number; value: number };
export type OkeyMeld = {
  ids: number[];
  faces: OkeyFace[];
  type: "run" | "set" | "pair";
  owner: number;
};
export type OkeyState = {
  hands: number[][];
  localTurn?: 0 | 1;
  stock: number[];
  discards: number[][];
  indicator: number;
  table: OkeyMeld[];
  opened: ("points" | "pairs" | null)[];
  phase: "draw" | "discard";
  difficulty: "easy" | "medium" | "hard";
  outcome: "playing" | "won" | "lost" | "draw";
  winner: number | null;
  score: number;
  moves: number;
  botActions: number[];
  extensions: Record<string, number>;
};
export type OkeyView = Omit<OkeyState, "hands" | "stock"> & {
  hand: number[];
  counts: number[];
  stockCount: number;
  revealed?: number[][];
};
export const printedOkey = (id: number): OkeyFace => ({
  color: Math.floor(id / 26),
  value: Math.floor((id % 26) / 2) + 1,
});
export const okeyFace = (indicator: number): OkeyFace => {
  const f = printedOkey(indicator);
  return { color: f.color, value: (f.value % 13) + 1 };
};
export function okeyTile(
  id: number,
  indicator: number,
): OkeyFace & { wild: boolean; fake: boolean } {
  const joker = okeyFace(indicator),
    face = id >= 104 ? joker : printedOkey(id);
  return {
    ...face,
    fake: id >= 104,
    wild: id < 104 && face.color === joker.color && face.value === joker.value,
  };
}
const same = (a: OkeyFace, b: OkeyFace) =>
  a.color === b.color && a.value === b.value;
// A meld records the exact represented faces so later extensions cannot silently move a joker.
export function okeyMeld(
  ids: number[],
  indicator: number,
  owner = 0,
): OkeyMeld | null {
  if (
    new Set(ids).size !== ids.length ||
    ids.some((id) => !Number.isInteger(id) || id < 0 || id > 105) ||
    ids.length < 2 ||
    ids.length > 13
  )
    return null;
  const natural = ids.filter((id) => !okeyTile(id, indicator).wild),
    wild = ids.filter((id) => okeyTile(id, indicator).wild);
  if (ids.length === 2) {
    if (
      natural.length === 2 &&
      !same(okeyTile(natural[0], indicator), okeyTile(natural[1], indicator))
    )
      return null;
    const f = natural.length
      ? okeyTile(natural[0], indicator)
      : { color: 0, value: 13 };
    return {
      ids: [...ids],
      faces: ids.map(() => ({ color: f.color, value: f.value })),
      type: "pair",
      owner,
    };
  }
  const fs = natural.map((id) => okeyTile(id, indicator));
  if (
    ids.length <= 4 &&
    fs.every((f) => f.value === fs[0]?.value) &&
    new Set(fs.map((f) => f.color)).size === fs.length
  ) {
    const missing = [0, 1, 2, 3].filter((c) => !fs.some((f) => f.color === c));
    const faces = fs.map((f) => ({ color: f.color, value: f.value }));
    wild.forEach((_, i) =>
      faces.push({ color: missing[i], value: fs[0]?.value || 13 }),
    );
    return { ids: [...natural, ...wild], faces, type: "set", owner };
  }
  if (
    !fs.every((f) => f.color === fs[0]?.color) ||
    new Set(fs.map((f) => f.value)).size !== fs.length
  )
    return null;
  for (let start = 14 - ids.length; start >= 1; start--) {
    if (!fs.every((f) => f.value >= start && f.value < start + ids.length))
      continue;
    const pool = [...wild],
      ordered: number[] = [],
      faces: OkeyFace[] = [];
    for (let value = start; value < start + ids.length; value++) {
      ordered.push(
        natural.find((id) => okeyTile(id, indicator).value === value) ??
          pool.pop()!,
      );
      faces.push({ color: fs[0]?.color || 0, value });
    }
    return { ids: ordered, faces, type: "run", owner };
  }
  return null;
}
export const okeyMeldPoints = (m: OkeyMeld) =>
  m.faces.reduce((n, f) => n + f.value, 0);
function candidates(
  hand: number[],
  indicator: number,
  pairs: boolean,
): OkeyMeld[] {
  const result = new Map<string, OkeyMeld>();
  function add(ids: number[]) {
    const m = okeyMeld(ids, indicator);
    if (m && (m.type === "pair") === pairs)
      result.set([...ids].sort((a, b) => a - b).join(","), m);
  }
  if (pairs) {
    for (let i = 0; i < hand.length; i++)
      for (let j = i + 1; j < hand.length; j++) add([hand[i], hand[j]]);
    return [...result.values()];
  }
  const wild = hand.filter((id) => okeyTile(id, indicator).wild);
  // Enumerate face combinations instead of all 2^22 subsets of a rack.
  function product(faces: OkeyFace[], at = 0, chosen: number[] = []) {
    if (at === faces.length) {
      add(chosen);
      return;
    }
    for (const id of hand)
      if (
        !chosen.includes(id) &&
        same(okeyTile(id, indicator), faces[at]) &&
        !okeyTile(id, indicator).wild
      )
        product(faces, at + 1, [...chosen, id]);
    for (const joker of wild)
      if (!chosen.includes(joker)) product(faces, at + 1, [...chosen, joker]);
  }
  for (let color = 0; color < 4; color++)
    for (let start = 1; start <= 11; start++)
      for (let len = 3; start + len <= 14; len++) {
        const faces = Array.from({ length: len }, (_, i) => ({
          color,
          value: start + i,
        }));
        if (
          faces.filter(
            (f) =>
              !hand.some(
                (id) =>
                  !okeyTile(id, indicator).wild &&
                  same(okeyTile(id, indicator), f),
              ),
          ).length <= wild.length
        )
          product(faces);
      }
  for (let value = 1; value <= 13; value++)
    for (const colors of [
      [0, 1, 2],
      [0, 1, 3],
      [0, 2, 3],
      [1, 2, 3],
      [0, 1, 2, 3],
    ])
      product(colors.map((color) => ({ color, value })));
  return [...result.values()];
}
export function okeyPlan(
  hand: number[],
  indicator: number,
  pairs = false,
): OkeyMeld[] {
  const all = candidates(hand, indicator, pairs).map((m) => ({
    m,
    mask: m.ids.reduce((v, id) => v | (1 << hand.indexOf(id)), 0),
  }));
  const byTile = hand.map((_, i) => all.filter((c) => c.mask & (1 << i)));
  const memo = new Map<number, { value: number; groups: OkeyMeld[] }>();
  let visits = 0;
  function solve(mask: number): { value: number; groups: OkeyMeld[] } {
    if (!mask || ++visits > 40000) return { value: 0, groups: [] };
    const hit = memo.get(mask);
    if (hit) return hit;
    const i = 31 - Math.clz32(mask & -mask);
    let best = solve(mask & ~(1 << i));
    for (const c of byTile[i])
      if ((mask & c.mask) === c.mask) {
        const tail = solve(mask ^ c.mask),
          value = tail.value + (pairs ? 100 : okeyMeldPoints(c.m));
        if (value > best.value) best = { value, groups: [c.m, ...tail.groups] };
      }
    memo.set(mask, best);
    return best;
  }
  return solve((1 << hand.length) - 1).groups;
}
export function newOkey(
  difficulty: OkeyState["difficulty"] = "easy",
  random = Math.random,
  friend = false,
): OkeyState {
  const deck = Array.from({ length: 106 }, (_, i) => i);
  for (let i = 105; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  const index = deck.findIndex((id) => id < 104),
    indicator = deck.splice(index, 1)[0];
  const hands = [
    deck.splice(0, 22),
    deck.splice(0, 21),
    deck.splice(0, 21),
    deck.splice(0, 21),
  ];
  return {
    hands,
    ...(friend ? { localTurn: 0 as const } : {}),
    stock: deck,
    discards: [[], [], [], []],
    indicator,
    table: [],
    opened: [null, null, null, null],
    phase: "discard",
    difficulty,
    outcome: "playing",
    winner: null,
    score: 0,
    moves: 0,
    botActions: [],
    extensions: {},
  };
}
function lay(s: OkeyState, player: number, groups: number[][]) {
  const hand = s.hands[player],
    ids = groups.flat();
  if (
    !groups.length ||
    ids.length >= hand.length ||
    new Set(ids).size !== ids.length ||
    !ids.every((id) => hand.includes(id))
  )
    return false;
  const melds = groups.map((g) => okeyMeld(g, s.indicator, player));
  if (melds.some((m) => !m)) return false;
  const valid = melds as OkeyMeld[],
    route = valid.every((m) => m.type === "pair")
      ? "pairs"
      : valid.every((m) => m.type !== "pair")
        ? "points"
        : null;
  if (!route || (s.opened[player] === "pairs" && route !== "pairs"))
    return false;
  if (
    !s.opened[player] &&
    (route === "pairs"
      ? valid.length < 5
      : valid.reduce((v, m) => v + okeyMeldPoints(m), 0) < 101)
  )
    return false;
  if (
    s.opened[player] === "points" &&
    route === "pairs" &&
    !s.opened.includes("pairs")
  )
    return false;
  s.opened[player] ??= route;
  s.table.push(...valid);
  s.hands[player] = hand.filter((id) => !ids.includes(id));
  return true;
}
function extend(
  s: OkeyState,
  player: number,
  tile: number,
  index: number,
  end: unknown,
) {
  const m = s.table[index],
    hand = s.hands[player];
  if (
    !s.opened[player] ||
    !m ||
    !hand.includes(tile) ||
    hand.length < 2 ||
    m.type === "pair"
  )
    return false;
  const f = okeyTile(tile, s.indicator);
  let target: OkeyFace;
  if (m.type === "run") {
    if (end !== "left" && end !== "right") return false;
    if ((s.extensions[`${index}/${end}`] || 0) >= 2) return false;
    target = {
      color: m.faces[0].color,
      value: end === "left" ? m.faces[0].value - 1 : m.faces.at(-1)!.value + 1,
    };
  } else {
    const color = f.wild
      ? [0, 1, 2, 3].find((c) => !m.faces.some((v) => v.color === c))
      : f.color;
    if (color === undefined || m.faces.some((v) => v.color === color))
      return false;
    target = { color, value: m.faces[0].value };
  }
  if (target.value < 1 || target.value > 13 || (!f.wild && !same(f, target)))
    return false;
  if (end === "left" && m.type === "run") {
    m.ids.unshift(tile);
    m.faces.unshift(target);
  } else {
    m.ids.push(tile);
    m.faces.push(target);
  }
  if (m.type === "run")
    s.extensions[`${index}/${end}`] =
      (s.extensions[`${index}/${end}`] || 0) + 1;
  hand.splice(hand.indexOf(tile), 1);
  return true;
}
function replace(
  s: OkeyState,
  player: number,
  tile: number,
  index: number,
  position: number,
) {
  const m = s.table[index],
    hand = s.hands[player];
  if (
    !s.opened[player] ||
    !m ||
    !m.faces[position] ||
    m.type === "pair" ||
    !hand.includes(tile) ||
    okeyTile(tile, s.indicator).wild
  )
    return false;
  if (
    !okeyTile(m.ids[position], s.indicator).wild ||
    !same(okeyTile(tile, s.indicator), m.faces[position])
  )
    return false;
  if (m.type === "set" && m.ids.length !== 4) return false;
  hand[hand.indexOf(tile)] = m.ids[position];
  m.ids[position] = tile;
  return true;
}
function bestOpening(s: OkeyState, player: number) {
  const points = okeyPlan(s.hands[player], s.indicator),
    pairs = okeyPlan(s.hands[player], s.indicator, true);
  const canPoints = points.reduce((n, m) => n + okeyMeldPoints(m), 0) >= 101,
    canPairs = pairs.length >= 5;
  if (s.opened[player] === "pairs") return pairs;
  if (s.opened[player] === "points") return points;
  return canPoints ? points : canPairs ? pairs : [];
}
// A discard may be taken only when it can immediately be laid down. This is atomic.
function takeDiscard(s: OkeyState, player: number) {
  const pile = s.discards[(player + 3) % 4],
    tile = pile.at(-1);
  if (tile === undefined || okeyTile(tile, s.indicator).wild) return false;
  const trial: OkeyState = JSON.parse(JSON.stringify(s));
  trial.hands[player].push(tile);
  const plan = bestOpening(trial, player);
  if (
    plan.some((m) => m.ids.includes(tile)) &&
    lay(
      trial,
      player,
      plan.map((m) => m.ids),
    )
  ) {
    trial.discards[(player + 3) % 4].pop();
    Object.assign(s, trial);
    return true;
  }
  if (trial.opened[player])
    for (let i = 0; i < trial.table.length; i++)
      for (const side of ["left", "right"]) {
        if (extend(trial, player, tile, i, side)) {
          trial.discards[(player + 3) % 4].pop();
          Object.assign(s, trial);
          return true;
        }
      }
  return false;
}
function finish(s: OkeyState, winner: number | null) {
  s.winner = winner;
  s.outcome = winner === null ? "draw" : winner === 0 ? "won" : "lost";
  s.score = winner === 0 ? 100 : 0;
}
function botTurn(s: OkeyState, player: number, random: () => number) {
  s.extensions = {};
  if (!takeDiscard(s, player)) {
    if (!s.stock.length) {
      finish(s, null);
      return;
    }
    s.hands[player].push(s.stock.pop()!);
  }
  const plan = bestOpening(s, player);
  if (plan.length) {
    // Keep a tile for the compulsory final discard.
    while (
      plan.length &&
      plan.flatMap((m) => m.ids).length >= s.hands[player].length
    )
      plan.pop();
    if (plan.length)
      lay(
        s,
        player,
        plan.map((m) => m.ids),
      );
  }
  if (s.opened[player]) {
    let changed = true;
    while (changed && s.hands[player].length > 1) {
      changed = false;
      outer: for (const tile of s.hands[player])
        for (let i = 0; i < s.table.length; i++)
          for (const side of ["left", "right"])
            if (extend(s, player, tile, i, side)) {
              changed = true;
              break outer;
            }
    }
  }
  const hand = s.hands[player];
  let discard = hand[Math.floor(random() * hand.length)];
  if (s.difficulty !== "easy" && hand.length > 1) {
    // Only the bot's own tiles and public indicator are used to choose a discard.
    const strength = (id: number) => {
      const f = okeyTile(id, s.indicator);
      if (f.wild) return 100;
      return (
        hand.reduce((n, other) => {
          if (other === id) return n;
          const b = okeyTile(other, s.indicator);
          return (
            n +
            (b.value === f.value ? 3 : 0) +
            (b.color === f.color &&
            Math.abs(b.value - f.value) <= (s.difficulty === "hard" ? 2 : 1)
              ? 2
              : 0)
          );
        }, 0) -
        f.value / 100
      );
    };
    discard = hand.reduce((a, b) => (strength(a) < strength(b) ? a : b));
  }
  hand.splice(hand.indexOf(discard), 1);
  s.discards[player].push(discard);
  s.botActions.push(player);
  if (!hand.length) finish(s, player);
}
export function moveOkey(
  s: OkeyState,
  input: Record<string, unknown>,
  random = Math.random,
): OkeyState | null {
  if (s.outcome !== "playing") return null;
  const n: OkeyState = JSON.parse(JSON.stringify(s));
  n.botActions = [];
  const player = n.localTurn ?? 0;
  if (input.kind === "draw" || input.kind === "take") {
    if (n.phase !== "draw") return null;
    if (input.kind === "take") {
      if (!takeDiscard(n, player)) return null;
    } else {
      if (!n.stock.length) {
        finish(n, null);
        return n;
      }
      n.hands[player].push(n.stock.pop()!);
    }
    n.phase = "discard";
  } else if (input.kind === "meld") {
    const groups = input.groups;
    if (
      n.phase !== "discard" ||
      !Array.isArray(groups) ||
      groups.length > 11 ||
      !groups.every((g) => Array.isArray(g) && g.every(Number.isInteger)) ||
      !lay(n, player, groups)
    )
      return null;
  } else if (input.kind === "extend" || input.kind === "replace") {
    if (
      n.phase !== "discard" ||
      !Number.isInteger(input.tile) ||
      !Number.isInteger(input.meld)
    )
      return null;
    if (
      input.kind === "extend"
        ? !extend(n, player, Number(input.tile), Number(input.meld), input.side)
        : !Number.isInteger(input.position) ||
          !replace(
            n,
            player,
            Number(input.tile),
            Number(input.meld),
            Number(input.position),
          )
    )
      return null;
  } else if (input.kind === "discard") {
    if (n.phase !== "discard" || !n.hands[player].includes(input.tile as number))
      return null;
    n.hands[player].splice(n.hands[player].indexOf(input.tile as number), 1);
    n.discards[player].push(input.tile as number);
    if (!n.hands[player].length) {
      finish(n, player);
      return n;
    }
    if (n.localTurn === 0) n.localTurn = 1;
    else {
      for (let p = n.localTurn === 1 ? 2 : 1; p < 4 && n.outcome === "playing"; p++)
        botTurn(n, p, random);
      if (n.localTurn === 1 && n.outcome === "playing") n.localTurn = 0;
    }
    n.phase = "draw";
    n.extensions = {};
  } else return null;
  n.moves++;
  return n;
}
export function okeyView(s: OkeyState): OkeyView {
  const { hands, stock, ...publicState } = s;
  const player = s.localTurn ?? 0;
  const rotate = <T,>(items: T[]) => [...items.slice(player), ...items.slice(0, player)];
  return {
    ...publicState,
    hand: [...hands[player]],
    opened: rotate(s.opened),
    discards: rotate(s.discards),
    table: s.table.map(meld => ({...meld, owner:(meld.owner+4-player)%4})),
    counts: rotate(hands).map((h) => h.length),
    stockCount: stock.length,
    ...(s.outcome !== "playing" ? { revealed: rotate(hands).map((h) => [...h]) } : {}),
  };
}
