import type { Difficulty } from "./bots";

export type GolfPoint = { x: number; y: number };
export type GolfRegion = readonly [
  x: number,
  y: number,
  width: number,
  height: number,
];
type Course = {
  tee: GolfPoint;
  cup: GolfPoint;
  par: number;
  width: number;
  walls?: GolfRegion[];
  sand?: GolfRegion[];
  water?: GolfRegion[];
};
export const golfWidth = 320;
export const golfHeight = 460;
export const golfRadius = 5.5;
export const golfPull = 92;
export const golfMinPull = 7;
export const golfStrokeLimit = 3;
const originalCourses: readonly Course[] = [
  { tee: { x: 160, y: 402 }, cup: { x: 160, y: 64 }, width: 132, par: 2 },
  { tee: { x: 104, y: 405 }, cup: { x: 211, y: 72 }, width: 172, par: 2 },
  {
    tee: { x: 158, y: 402 },
    cup: { x: 170, y: 65 },
    width: 195,
    par: 3,
    walls: [[95, 211, 109, 15]],
  },
  {
    tee: { x: 217, y: 400 },
    cup: { x: 98, y: 66 },
    width: 211,
    par: 3,
    sand: [[91, 169, 114, 112]],
  },
  {
    tee: { x: 202, y: 402 },
    cup: { x: 109, y: 64 },
    width: 217,
    par: 3,
    water: [[112, 183, 96, 83]],
  },
  {
    tee: { x: 129, y: 400 },
    cup: { x: 209, y: 76 },
    width: 203,
    par: 3,
    walls: [
      [62, 268, 105, 15],
      [170, 153, 91, 15],
    ],
  },
  {
    tee: { x: 164, y: 400 },
    cup: { x: 160, y: 68 },
    width: 210,
    par: 3,
    sand: [
      [61, 119, 70, 205],
      [190, 119, 70, 205],
    ],
    walls: [[145, 217, 34, 45]],
  },
  {
    tee: { x: 225, y: 400 },
    cup: { x: 94, y: 66 },
    width: 222,
    par: 4,
    water: [[83, 198, 119, 65]],
    walls: [[164, 119, 106, 15]],
  },
  {
    tee: { x: 99, y: 398 },
    cup: { x: 222, y: 64 },
    width: 224,
    par: 3,
    walls: [[143, 123, 17, 184]],
    sand: [[77, 182, 55, 132]],
  },
  {
    tee: { x: 163, y: 402 },
    cup: { x: 200, y: 66 },
    width: 237,
    par: 4,
    water: [[84, 230, 150, 47]],
    sand: [[150, 101, 75, 88]],
  },
  {
    tee: { x: 201, y: 405 },
    cup: { x: 112, y: 70 },
    width: 222,
    par: 4,
    walls: [
      [51, 295, 126, 17],
      [154, 197, 114, 17],
      [51, 111, 126, 17],
    ],
  },
  {
    tee: { x: 90, y: 405 },
    cup: { x: 227, y: 64 },
    width: 241,
    par: 4,
    water: [[115, 126, 94, 155]],
    walls: [[146, 319, 120, 16]],
  },
];
const widths = [174, 190, 210, 224, 228, 232, 236, 244, 248, 252, 254, 264];
export const golfCourses = originalCourses.map((course, index) => ({
  ...course,
  width: widths[index],
  par: Math.min(course.par, golfStrokeLimit),
}));
type Rules = 1 | 2;
export function golfCourse(hole: number, rules: Rules = 2) {
  return (rules === 1 ? originalCourses : golfCourses)[hole];
}
const winds: readonly GolfPoint[] = [
  { x: 0.036, y: 0 },
  { x: -0.044, y: 0.018 },
  { x: 0.051, y: -0.024 },
  { x: -0.058, y: -0.016 },
  { x: 0.062, y: 0.031 },
  { x: -0.073, y: 0.028 },
  { x: 0.085, y: -0.029 },
  { x: -0.089, y: -0.038 },
];
const calm = { x: 0, y: 0 };
export const golfWind = (hole: number, rules: Rules = 2) =>
  rules === 2 ? (winds[hole - 4] ?? calm) : calm;

export function golfTheme(hole: number) {
  return hole < 4 ? "park" : hole < 8 ? "city" : "desert";
}

export function golfBounds(course: Course) {
  return {
    left: (golfWidth - course.width) / 2,
    right: (golfWidth + course.width) / 2,
    top: 39,
    bottom: 427,
  };
}
function inside(
  point: GolfPoint,
  [x, y, width, height]: GolfRegion,
  padding = 0,
) {
  return (
    point.x >= x - padding &&
    point.x <= x + width + padding &&
    point.y >= y - padding &&
    point.y <= y + height + padding
  );
}
const bounded = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

function rollGolf(
  hole: number,
  from: GolfPoint,
  pull: GolfPoint,
  rules: Rules,
  record: boolean,
) {
  const course = golfCourse(hole, rules);
  const { left, right, top, bottom } = golfBounds(course);
  const path = record ? [from] : [];
  const wind = golfWind(hole, rules);
  const walls = course.walls ?? [];
  let point = { ...from };
  let holed = false;
  let splash = false;
  const power = Math.min(1, golfPull / Math.max(1, Math.hypot(pull.x, pull.y)));
  let vx = pull.x * power * 0.137,
    vy = pull.y * power * 0.137;
  for (let step = 0; step < 300; step++) {
    const windEffect = Math.min(1, Math.hypot(vx, vy) / 3);
    vx += wind.x * windEffect;
    vy += wind.y * windEffect;
    const x = bounded(point.x + vx, left + golfRadius, right - golfRadius);
    const y = bounded(point.y + vy, top + golfRadius, bottom - golfRadius);
    if (
      x !== point.x + vx ||
      walls.some((region) => inside({ x, y: point.y }, region, golfRadius))
    )
      vx *= -0.78;
    else point.x = x;
    if (
      y !== point.y + vy ||
      walls.some((region) => inside({ x: point.x, y }, region, golfRadius))
    )
      vy *= -0.78;
    else point.y = y;
    if (record && step % 2 === 0) path.push({ ...point });
    if (Math.hypot(point.x - course.cup.x, point.y - course.cup.y) <= 9) {
      point = { ...course.cup };
      holed = true;
      break;
    }
    if (course.water?.some((region) => inside(point, region))) {
      splash = true;
      break;
    }
    const drag = course.sand?.some((region) => inside(point, region))
      ? 0.9
      : 0.977;
    vx *= drag;
    vy *= drag;
    if (Math.hypot(vx, vy) < 0.14) break;
  }
  if (record) path.push({ ...point });
  return { path, end: splash ? from : point, holed, splash };
}

export function simulateGolf(
  hole: number,
  from: GolfPoint,
  pull: GolfPoint,
  rules: Rules = 2,
) {
  return rollGolf(hole, from, pull, rules, true);
}

export function golfBotShot(
  state: GolfState,
  difficulty: Difficulty,
  random = Math.random,
) {
  const { hole, turn, players } = state;
  const rules = state.rules ?? 1;
  const { cup } = golfCourse(hole, rules);
  const ball = players[turn];
  const heading = Math.atan2(cup.y - ball.y, cup.x - ball.x);
  const angles = difficulty === "hard" ? 40 : difficulty === "medium" ? 24 : 16;
  const aimOffset = difficulty === "easy" ? (random() - 0.5) * 0.45 : 0;
  let best = -Infinity;
  let pull = { x: 0, y: -golfPull };
  for (let i = 0; i < angles; i++) {
    const angle = heading + aimOffset + (i * Math.PI * 2) / angles;
    for (const strength of [18, 32, 47, 63, 78, golfPull]) {
      const candidate = {
        x: Math.round(Math.cos(angle) * strength),
        y: Math.round(Math.sin(angle) * strength),
      };
      const shot = rollGolf(hole, ball, candidate, rules, false);
      const distance = Math.hypot(shot.end.x - cup.x, shot.end.y - cup.y);
      const score = shot.holed ? 1000 : -distance - (shot.splash ? 480 : 0);
      if (score > best) {
        best = score;
        pull = candidate;
      }
    }
  }
  return pull;
}

type Ball = GolfPoint & { strokes: number; total: number; complete: boolean };
export type GolfShot = {
  hole: number;
  player: number;
  strokes: number;
  from: GolfPoint;
  pull: GolfPoint;
};
export type GolfState = {
  rules?: Rules;
  strokeLimit?: number;
  hole: number;
  players: Ball[];
  turn: number;
  revision: number;
  last: GolfShot | null;
  winners: number[];
  finished: boolean;
};
function teePositions(hole: number, count: number, rules: Rules) {
  const { tee } = golfCourse(hole, rules);
  return Array.from({ length: count }, (_, index) => ({
    x: tee.x + (rules === 2 ? (index - (count - 1) / 2) * 14 : 0),
    y: tee.y,
  }));
}

export function newGolf(count: number): GolfState {
  return {
    rules: 2,
    strokeLimit: golfStrokeLimit,
    hole: 0,
    turn: 0,
    revision: 0,
    last: null,
    winners: [],
    finished: false,
    players: teePositions(0, count, 2).map((tee) => ({
      ...tee,
      total: 0,
      strokes: 0,
      complete: false,
    })),
  };
}
export function moveGolf(
  state: GolfState,
  input: Record<string, unknown>,
): GolfState | null {
  const { x, y } = input;
  if (
    state.finished ||
    input.kind !== "putt" ||
    typeof x !== "number" ||
    typeof y !== "number" ||
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    Math.hypot(x, y) < golfMinPull ||
    Math.hypot(x, y) > golfPull + 1
  )
    return null;
  const { turn, hole } = state;
  const player = state.players[turn];
  const from = { x: player.x, y: player.y },
    pull = { x, y };
  const rules = state.rules ?? 1;
  const shot = rollGolf(hole, from, pull, rules, false);
  let players = [...state.players];
  const strokes = player.strokes + 1;
  players[turn] = {
    ...shot.end,
    strokes,
    total: player.total + 1,
    complete: shot.holed || strokes >= (state.strokeLimit ?? 6),
  };
  const next = {
    ...state,
    players,
    revision: state.revision + 1,
    last: { hole, player: turn, strokes, from, pull },
  };
  if (players.every((ball) => ball.complete)) {
    if (hole + 1 === golfCourses.length) {
      const fewest = Math.min(...players.map((ball) => ball.total));
      return {
        ...next,
        finished: true,
        winners: players.flatMap((ball, index) =>
          ball.total === fewest ? [index] : [],
        ),
      };
    }
    players = teePositions(hole + 1, players.length, rules).map(
      (tee, index) => ({
        ...tee,
        strokes: 0,
        total: players[index].total,
        complete: false,
      }),
    );
    return {
      ...next,
      hole: hole + 1,
      players,
      turn: (hole + 1) % players.length,
    };
  }
  let following = (turn + 1) % players.length;
  while (players[following].complete)
    following = (following + 1) % players.length;
  return { ...next, turn: following };
}
