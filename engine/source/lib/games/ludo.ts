export type LudoSeat = 0 | 1 | 2 | 3;
export type LudoDifficulty = "easy" | "medium" | "hard";
type BoardPoint = readonly [row: number, column: number];
export const ludoSeats = [0, 1, 2, 3] as const;
export const ludoParked = -1;
export const ludoHome = 56;
export const ludoColors = ["Qırmızı", "Mavi", "Sarı", "Yaşıl"] as const;

const firstTrack: BoardPoint[] = [
  [6, 1],
  [6, 2],
  [6, 3],
  [6, 4],
  [6, 5],
  [5, 6],
  [4, 6],
  [3, 6],
  [2, 6],
  [1, 6],
  [0, 6],
  [0, 7],
  [0, 8],
];
export function ludoRotate(
  [row, column]: BoardPoint,
  seat: LudoSeat,
): BoardPoint {
  switch (seat) {
    case 0:
      return [row, column];
    case 1:
      return [column, 14 - row];
    case 2:
      return [14 - row, 14 - column];
    case 3:
      return [14 - column, row];
  }
}
export const ludoTrack = ludoSeats.flatMap((seat) =>
  firstTrack.map((point) => ludoRotate(point, seat)),
);
export const ludoStars = ludoSeats.map((seat) => seat * 13 + 8);
export const ludoSafe = new Set(
  ludoSeats.flatMap((seat) => [seat * 13, seat * 13 + 8]),
);
const trackPosition = (seat: LudoSeat, progress: number) =>
  (seat * 13 + progress) % 52;
const yard: BoardPoint[] = [
  [1.5, 1.5],
  [1.5, 3.5],
  [3.5, 1.5],
  [3.5, 3.5],
];
export function ludoPoint(
  seat: LudoSeat,
  progress: number,
  piece: number,
): BoardPoint {
  if (progress === ludoParked) return ludoRotate(yard[piece], seat);
  if (progress <= 50) return ludoTrack[trackPosition(seat, progress)];
  return ludoRotate([7, progress - 50], seat);
}

type LudoEvent =
  | {
      kind: "roll";
      seat: LudoSeat;
      die: number;
    }
  | {
      kind: "move";
      seat: LudoSeat;
      piece: number;
      from: number;
      to: number;
      captured: number;
    };

export type LudoState = {
  seats: LudoSeat[];
  pawns: number[][];
  turn: LudoSeat;
  die: number | null;
  winner: LudoSeat | null;
  revision: number;
  event?: LudoEvent;
};

export function newLudo(count: 2 | 3 | 4 = 2): LudoState {
  return {
    seats: count === 2 ? [0, 2] : [...ludoSeats.slice(0, count)],
    pawns: ludoSeats.map(() => Array<number>(4).fill(ludoParked)),
    turn: 0,
    die: null,
    winner: null,
    revision: 0,
  };
}

export function ludoTarget(progress: number, die: number) {
  if (progress === ludoParked) return die === 6 ? 0 : null;
  const to = progress + die;
  return to <= ludoHome ? to : null;
}
export function ludoChoices(s: LudoState): number[] {
  if (s.winner !== null || s.die === null) return [];
  const die = s.die;
  return s.pawns[s.turn].flatMap((progress, piece) =>
    ludoTarget(progress, die) === null ? [] : [piece],
  );
}
const nextSeat = (s: LudoState) =>
  s.seats[(s.seats.indexOf(s.turn) + 1) % s.seats.length];

function capturesAt(s: LudoState, seat: LudoSeat, to: number) {
  if (to > 50 || ludoSafe.has(trackPosition(seat, to))) return [];
  const cell = trackPosition(seat, to);
  return s.seats
    .filter((other) => other !== seat)
    .flatMap((other) =>
      s.pawns[other].flatMap((progress, piece) =>
        progress >= 0 &&
        progress <= 50 &&
        trackPosition(other, progress) === cell
          ? [{ seat: other, piece }]
          : [],
      ),
    );
}

export function moveLudo(
  s: LudoState,
  input: Record<string, unknown>,
  random = Math.random,
): LudoState | null {
  if (s.winner !== null) return null;
  if (input.kind === "roll" && s.die === null) {
    const die = 1 + Math.floor(random() * 6);
    const next: LudoState = {
      ...s,
      die,
      revision: s.revision + 1,
      event: { kind: "roll", seat: s.turn, die },
    };
    return ludoChoices(next).length
      ? next
      : { ...next, die: null, turn: nextSeat(s) };
  }
  if (
    input.kind !== "move" ||
    s.die === null ||
    typeof input.piece !== "number" ||
    !ludoChoices(s).includes(input.piece)
  )
    return null;
  const piece = input.piece;
  const from = s.pawns[s.turn][piece];
  const to = ludoTarget(from, s.die)!;
  const captured = capturesAt(s, s.turn, to);
  const pawns = s.pawns.map((pawnList) => [...pawnList]);
  for (const victim of captured) pawns[victim.seat][victim.piece] = ludoParked;
  pawns[s.turn][piece] = to;
  const won = pawns[s.turn].every((progress) => progress === ludoHome);
  return {
    ...s,
    pawns,
    die: null,
    revision: s.revision + 1,
    turn: s.die === 6 || won ? s.turn : nextSeat(s),
    winner: won ? s.turn : null,
    event: {
      kind: "move",
      seat: s.turn,
      piece,
      from,
      to,
      captured: captured.length,
    },
  };
}

export function ludoBot(
  s: LudoState,
  difficulty: LudoDifficulty,
  random = Math.random,
) {
  const choices = ludoChoices(s);
  if (difficulty === "easy" || choices.length < 2)
    return choices[Math.floor(random() * choices.length)];
  function rate(piece: number) {
    const from = s.pawns[s.turn][piece],
      to = ludoTarget(from, s.die!)!;
    const capture = capturesAt(s, s.turn, to).length;
    let value = to === ludoHome ? 120 : from < 0 ? 34 : 10 + to / 2;
    value += capture * 72;
    if (difficulty === "hard" && to < 51) {
      const at = trackPosition(s.turn, to);
      if (ludoSafe.has(at)) value += 13;
      else
        for (const other of s.seats.filter((seat) => seat !== s.turn)) {
          value -=
            s.pawns[other].filter(
              (p) =>
                p >= 0 &&
                p <= 50 &&
                [1, 2, 3, 4, 5, 6].some(
                  (step) =>
                    p + step <= 50 && trackPosition(other, p + step) === at,
                ),
            ).length * 14;
        }
    }
    return value;
  }
  return choices.reduce((best, piece) =>
    rate(piece) > rate(best) ? piece : best,
  );
}
