export const estateBoard = [
  { name: "Başlanğıc", kind: "start" },
  { name: "Nar bağı", kind: "deed", district: 0, price: 100, rent: 16 },
  { name: "Şəhər xəbəri", kind: "news" },
  { name: "Çay bağı", kind: "deed", district: 0, price: 120, rent: 20 },
  { name: "Körpü haqqı", kind: "fee" },
  { name: "Sahil yolu", kind: "deed", district: 1, price: 150, rent: 24 },
  { name: "Bulvar", kind: "park" },
  { name: "Mayak", kind: "deed", district: 1, price: 170, rent: 28 },
  { name: "Şəhər xəbəri", kind: "news" },
  { name: "Sənət küçəsi", kind: "deed", district: 2, price: 190, rent: 32 },
  { name: "Kino meydanı", kind: "deed", district: 2, price: 210, rent: 36 },
  { name: "Sərgi zalı", kind: "deed", district: 2, price: 230, rent: 40 },
  { name: "Şəhər fondu", kind: "fund" },
  { name: "Daş qala", kind: "deed", district: 3, price: 240, rent: 42 },
  { name: "Qala qapısı", kind: "deed", district: 3, price: 260, rent: 46 },
  { name: "Şəhər xəbəri", kind: "news" },
  { name: "Körpü haqqı", kind: "fee" },
  { name: "İpək bazarı", kind: "deed", district: 4, price: 280, rent: 50 },
  { name: "Karvansara", kind: "park" },
  { name: "Zərgər sırası", kind: "deed", district: 4, price: 300, rent: 55 },
  { name: "Bağ evi", kind: "deed", district: 5, price: 320, rent: 60 },
  { name: "Şəhər xəbəri", kind: "news" },
  { name: "Təpə bağı", kind: "deed", district: 5, price: 340, rent: 66 },
  { name: "Panorama", kind: "deed", district: 5, price: 360, rent: 72 },
] as const;
type EstateMessage = { key: string; args?: (string | number)[] };
type Player = { cash: number; position: number; active: boolean };
type Deed = { owner: number; level: number };
export type EstateGame = {
  players: Player[];
  deeds: Partial<Record<number, Deed>>;
  turn: number;
  turns: number;
  dice: [number, number] | null;
  phase: "roll" | "offer" | "finish-turn" | "finished";
  winners: number[];
  message: EstateMessage | null;
};
type EstateMove =
  | { kind: "roll"; dice: [number, number]; news: number }
  | { kind: "buy" | "pass" }
  | { kind: "improve"; tile: number };
export const estateRounds = 12;
export const estateSalary = 180;

export function estateNew(count = 4): EstateGame {
  return {
    players: Array.from({ length: count }, () => ({
      cash: 850,
      active: true,
      position: 0,
    })),
    deeds: {},
    turn: 0,
    turns: 0,
    dice: null,
    phase: "roll",
    winners: [],
    message: null,
  };
}

export function estatePoint(index: number) {
  if (index < 7) return [7, 7 - index];
  if (index < 13) return [13 - index, 1];
  if (index < 19) return [1, index - 11];
  return [index - 17, 7];
}

export function estateCost(index: number) {
  const tile = estateBoard[index];
  return tile?.kind === "deed" ? Math.round(tile.price / 2) : 0;
}

export function estateWorth(state: EstateGame, player: number) {
  return estateBoard.reduce((sum, tile, index) => {
    const deed = state.deeds[index];
    return tile.kind === "deed" && deed?.owner === player
      ? sum + tile.price + deed.level * estateCost(index)
      : sum;
  }, state.players[player].cash);
}

function ownsDistrict(state: EstateGame, index: number, player: number) {
  const tile = estateBoard[index];
  return (
    tile.kind === "deed" &&
    estateBoard.every(
      (other, i) =>
        other.kind !== "deed" ||
        other.district !== tile.district ||
        state.deeds[i]?.owner === player,
    )
  );
}
export function estateRent(state: EstateGame, index: number) {
  const tile = estateBoard[index],
    deed = state.deeds[index];
  if (!deed || tile.kind !== "deed") return 0;
  return (
    tile.rent *
    (deed.level
      ? 1 + 2 * deed.level
      : ownsDistrict(state, index, deed.owner)
        ? 2
        : 1)
  );
}
export function canImproveEstate(state: EstateGame, index: number) {
  const deed = state.deeds[index];
  return (
    state.phase === "finish-turn" &&
    deed?.owner === state.turn &&
    deed.level < 3 &&
    ownsDistrict(state, index, state.turn) &&
    state.players[state.turn].cash >= estateCost(index)
  );
}

function charge(state: EstateGame, amount: number, creditor?: number) {
  const player = state.players[state.turn];
  const paid = Math.min(amount, player.cash);
  player.cash -= paid;
  if (creditor !== undefined) state.players[creditor].cash += paid;
  if (paid === amount) return;
  player.active = false;
  estateBoard.forEach((_, index) => {
    if (state.deeds[index]?.owner !== state.turn) return;
    if (creditor === undefined) delete state.deeds[index];
    else
      state.deeds[index] = {
        owner: creditor,
        level: state.deeds[index]!.level,
      };
  });
  state.message = { key: "Oyunçu müflis oldu." };
}

function endTurn(state: EstateGame) {
  state.turns++;
  const active = state.players.flatMap((player, index) =>
    player.active ? [index] : [],
  );
  if (
    active.length <= 1 ||
    state.turns >= estateRounds * state.players.length
  ) {
    const best = Math.max(...active.map((index) => estateWorth(state, index)));
    state.winners = active.filter(
      (index) => estateWorth(state, index) === best,
    );
    state.phase = "finished";
    return;
  }
  do {
    state.turn = (state.turn + 1) % state.players.length;
  } while (!state.players[state.turn].active);
  state.dice = null;
  state.phase = "roll";
}

export function moveEstate(previous: EstateGame, move: EstateMove): EstateGame {
  const current = previous.players[previous.turn];
  const tile = estateBoard[current.position];
  if (
    move.kind === "roll" &&
    (previous.phase !== "roll" ||
      move.dice.some(
        (value) => !Number.isInteger(value) || value < 1 || value > 6,
      ))
  )
    return previous;
  if (
    move.kind === "buy" &&
    (previous.phase !== "offer" ||
      tile.kind !== "deed" ||
      previous.deeds[current.position] ||
      current.cash < tile.price)
  )
    return previous;
  if (
    move.kind === "pass" &&
    previous.phase !== "offer" &&
    previous.phase !== "finish-turn"
  )
    return previous;
  if (move.kind === "improve" && !canImproveEstate(previous, move.tile))
    return previous;
  const state = {
    ...previous,
    players: previous.players.map((player) => ({ ...player })),
    deeds: { ...previous.deeds },
  };
  const player = state.players[state.turn];
  if (move.kind === "improve") {
    const deed = state.deeds[move.tile]!;
    player.cash -= estateCost(move.tile);
    state.deeds[move.tile] = { ...deed, level: deed.level + 1 };
    state.message = { key: "Bina tikildi." };
  } else if (move.kind === "buy" && tile.kind === "deed") {
    player.cash -= tile.price;
    state.deeds[player.position] = { owner: state.turn, level: 0 };
    state.phase = "finish-turn";
    state.message = { key: "Əmlak alındı." };
  } else if (move.kind === "pass") {
    endTurn(state);
  } else if (move.kind === "roll") {
    const distance = player.position + move.dice[0] + move.dice[1];
    if (distance >= estateBoard.length) player.cash += estateSalary;
    player.position = distance % estateBoard.length;
    state.dice = move.dice;
    state.phase = "finish-turn";
    const landing = estateBoard[player.position],
      deed = state.deeds[player.position];
    state.message = { key: "Bu xanada ödəniş yoxdur." };
    if (landing.kind === "deed" && !deed) {
      if (player.cash >= landing.price) {
        state.phase = "offer";
        state.message = { key: "Bu əmlakı ala bilərsən." };
      } else state.message = { key: "Alış üçün pul çatmır." };
    } else if (landing.kind === "deed" && deed && deed.owner !== state.turn) {
      const rent = estateRent(state, player.position);
      state.message = { key: "{0} ₼ icarə ödəndi.", args: [rent] };
      charge(state, rent, deed.owner);
    } else if (
      landing.kind === "fee" ||
      landing.kind === "fund" ||
      landing.kind === "news"
    ) {
      const amount =
        landing.kind === "fee"
          ? -55
          : landing.kind === "fund"
            ? 75
            : ([-70, -35, 45, 95][move.news] ?? 0);
      state.message = {
        key: amount < 0 ? "{0} ₼ ödəniş." : "{0} ₼ qazanc.",
        args: [Math.abs(amount)],
      };
      if (amount < 0) charge(state, -amount);
      else player.cash += amount;
    }
    if (!player.active) endTurn(state);
  }
  return state;
}
