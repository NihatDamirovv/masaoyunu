export const raceLap = 1880;
export const raceLaps = 3;
export const raceLength = raceLap * raceLaps;
export const raceCountdown = 3;
export const onlineRaceLimit = 165;
export const laneWidth = 5.4;
export const roadHalf = laneWidth * 1.5;
export const traffic = Array.from({ length: 30 }, (_, i) => ({
  start: 260 + i * 179,
  lane: [2, 0, 1, 0, 2, 1, 2][i % 7],
  truck: i % 4 === 0,
  speed: i % 4 === 0 ? 34 + (i % 6) : 47 + ((i * 7) % 24),
}));
export function trafficDistance(
  vehicle: (typeof traffic)[number],
  elapsed: number,
) {
  return vehicle.start + vehicle.speed * elapsed;
}
const lanes = [1, 2, 1, 0, 2, 0, 1, 2, 0];
const kinds = ["barrier", "oil", "cones", "sand", "puddle", "crates"] as const;
export type RoadImpact = (typeof kinds)[number] | "wave" | "contact";
type Barrier = { at: number; lane: number; kind: (typeof kinds)[number] };

const barriers: Barrier[] = Array.from(
  { length: Math.floor((raceLength - 110) / 131) + 1 },
  (_, index) => ({
    at: 110 + 131 * index,
    lane: lanes[index % lanes.length],
    kind: kinds[index % kinds.length],
  }),
);
const mediumBarriers = barriers.flatMap((barrier, index) =>
  index % 3 === 1
    ? [
        barrier,
        {
          at: barrier.at + 60,
          lane: (barrier.lane + 1) % 3,
          kind: "cones" as const,
        },
      ]
    : [barrier],
);
const hardBarriers = barriers.flatMap((barrier, index): Barrier[] => {
  const lane = (barrier.lane + 1 + (index % 2)) % 3;
  return [
    barrier,
    { ...barrier, lane, kind: index % 2 ? "crates" : "cones" },
    {
      at: barrier.at + 68,
      lane: 3 - lane - barrier.lane,
      kind: index % 2 ? "puddle" : "cones",
    },
  ];
});
export function raceBarriers(difficulty: string) {
  return difficulty === "hard"
    ? hardBarriers
    : difficulty === "medium"
      ? mediumBarriers
      : barriers;
}

export type Driver = {
  elapsed: number;
  distance: number;
  lane: number;
  steering: number;
  speed: number;
  waveDistance: number;
  slow: number;
  lateralSpeed: number;
  impact: RoadImpact | null;
  impactAt: number;
  obstacle: number;
  finish: number | null;
};
export type RaceRival = Driver & {
  name?: string;
  steering?: number;
  color?: number;
};
export type Race = Driver & {
  rivals: RaceRival[];
  name?: string;
  color?: number;
};
export type RaceInput = { gas: boolean; brake: boolean; steer: number };
export const idleRaceInput: RaceInput = { gas: false, brake: false, steer: 0 };

export function newDriver(lane = 1): Driver {
  return {
    elapsed: 0,
    distance: 0,
    lane,
    steering: 0,
    speed: 0,
    waveDistance: -42,
    slow: 0,
    lateralSpeed: 0,
    impact: null,
    impactAt: -10,
    obstacle: 0,
    finish: null,
  };
}

export function newRace(): Race {
  return {
    ...newDriver(),
    rivals: [0, 1, 2].map((lane) => ({
      ...newDriver(lane),
      distance: 9 + lane * 8,
    })),
  };
}

export function racePlace(state: Race) {
  return (
    1 +
    state.rivals.filter((rival) =>
      state.finish === null
        ? rival.distance > state.distance
        : rival.finish !== null && rival.finish < state.finish,
    ).length
  );
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value));

export function roadCenter(distance: number) {
  const phase = (distance / raceLap) * Math.PI * 2;
  return (
    74 * Math.sin(phase) +
    25 * Math.sin(2 * phase) -
    18 * Math.sin(3 * phase) +
    33 * Math.sin(phase / 3)
  );
}

// Each contact changes different parts of the handling, then blends back to dry asphalt.
const handling = {
  oil: {
    duration: 1.55,
    retention: 0.96,
    traction: 0.16,
    drive: 0.88,
    kick: 1.5,
  },
  puddle: {
    duration: 0.62,
    retention: 0.79,
    traction: 0.34,
    drive: 0.75,
    kick: 0.38,
  },
  sand: {
    duration: 1.38,
    retention: 0.78,
    traction: 0.75,
    drive: 0.44,
    kick: 0,
  },
  cones: {
    duration: 0.32,
    retention: 0.94,
    traction: 0.9,
    drive: 0.96,
    kick: 0.85,
  },
  crates: {
    duration: 0.72,
    retention: 0.61,
    traction: 0.56,
    drive: 0.68,
    kick: 1.35,
  },
  barrier: {
    duration: 0.9,
    retention: 0.35,
    traction: 0.81,
    drive: 0.58,
    kick: 1.05,
  },
  wave: {
    duration: 0.7,
    retention: 0.72,
    traction: 0.43,
    drive: 0.69,
    kick: 0.48,
  },
  contact: {
    duration: 0.36,
    retention: 0.89,
    traction: 0.78,
    drive: 0.94,
    kick: 0.75,
  },
} satisfies Record<RoadImpact, object>;

function strike(state: Driver, kind: RoadImpact, direction: number) {
  const effect = handling[kind];
  state.lateralSpeed += direction * effect.kick * Math.min(1, state.speed / 75);
  state.speed *= effect.retention;
  state.impact = kind;
  state.impactAt = state.elapsed;
  state.slow = effect.duration;
}

export function resolveRaceContacts(drivers: Driver[]) {
  for (let i = 0; i < drivers.length; i++) {
    const a = drivers[i];
    for (const b of drivers.slice(i + 1)) {
      if (
        a.finish !== null ||
        b.finish !== null ||
        Math.abs(a.distance - b.distance) > 3.8 ||
        Math.abs(a.lane - b.lane) >= 0.49 ||
        Math.max(a.speed, b.speed) < 10
      )
        continue;
      if (
        [a, b].some(
          (car) =>
            car.impact === "contact" && car.elapsed - car.impactAt < 0.65,
        )
      )
        continue;
      const direction = a.lane <= b.lane ? -1 : 1;
      strike(a, "contact", direction);
      strike(b, "contact", -direction);
      a.lane = clamp(a.lane + direction * 0.16, 0, 2);
      b.lane = clamp(b.lane - direction * 0.16, 0, 2);
    }
  }
}

export function advanceDriver(
  state: Driver,
  dt: number,
  difficulty: string,
  input: RaceInput,
) {
  if (dt <= 0 || state.finish !== null) return false;
  const previousLane = state.lane;
  // Race rooms can resume from snapshots written before surface physics existed.
  state.lateralSpeed ??= 0;
  state.impact ??= null;
  state.impactAt ??= -10;
  const effect = state.impact && state.slow > 0 ? handling[state.impact] : null;
  const strength = effect
    ? Math.min(1, state.slow / (effect.duration * 0.45))
    : 0;
  const grip = 1 - strength * (1 - (effect?.traction ?? 1));
  const drive = 1 - strength * (1 - (effect?.drive ?? 1));
  const target = input.gas && !input.brake ? 114 * drive : 0;
  const rate = input.brake
    ? 138 * grip
    : target < state.speed
      ? state.impact === "sand" && effect
        ? 64
        : 25
      : 78 * drive;
  state.speed +=
    Math.sign(target - state.speed) *
    Math.min(Math.abs(target - state.speed), rate * dt);
  state.steering +=
    (clamp(input.steer, -1, 1) - state.steering) * Math.min(1, dt * 10);
  const pace = state.speed / 114;
  const bend =
    roadCenter(state.distance + 6) +
    roadCenter(state.distance - 6) -
    2 * roadCenter(state.distance);
  const requested =
    state.steering * Math.min(1, state.speed / 35) * 3.25 -
    bend * pace * pace * 1.2;
  state.lateralSpeed +=
    (requested - state.lateralSpeed) * (1 - Math.exp(-8 * grip * grip * dt));
  state.lane = clamp(state.lane + state.lateralSpeed * dt, 0, 2);
  if (
    (state.lane === 0 && state.lateralSpeed < 0) ||
    (state.lane === 2 && state.lateralSpeed > 0)
  )
    state.lateralSpeed = 0;
  const speed = state.speed;
  state.slow = Math.max(0, state.slow - dt);
  const old = state.distance;
  state.distance = Math.min(raceLength, old + dt * speed);
  if (state.distance === raceLength && speed > 0)
    state.finish = state.elapsed + (raceLength - old) / speed;
  let hit = false;
  const obstacles = raceBarriers(difficulty);
  while (
    obstacles[state.obstacle] &&
    obstacles[state.obstacle].at <= state.distance
  ) {
    const obstacle = obstacles[state.obstacle++];
    if (speed <= 0 || obstacle.at < old) continue;
    const progress = (obstacle.at - old) / (speed * dt);
    const lane = previousLane + (state.lane - previousLane) * progress;
    const radius = (obstacle.kind === "cones" ? 1.81 : 2.44) / laneWidth;
    if (Math.abs(lane - obstacle.lane) < radius) {
      const offset = lane - obstacle.lane;
      const direction =
        Math.abs(offset) > 0.07
          ? Math.sign(offset)
          : obstacle.lane === 0
            ? 1
            : obstacle.lane === 2
              ? -1
              : state.obstacle % 2
                ? 1
                : -1;
      strike(state, obstacle.kind, direction);
      hit = true;
    }
  }
  if (state.elapsed > 1.25 && state.finish === null) {
    const waveSpeed =
      difficulty === "hard" ? 81 : difficulty === "medium" ? 71 : 62;
    state.waveDistance = Math.max(
      state.distance - 52,
      state.waveDistance + waveSpeed * dt,
    );
    if (state.waveDistance >= state.distance - 2.4) {
      state.waveDistance = state.distance - 38;
      strike(state, "wave", state.lane > 1 ? -1 : 1);
      hit = true;
    }
  }
  for (const vehicle of traffic) {
    const before = old - trafficDistance(vehicle, state.elapsed);
    if (trafficDistance(vehicle, state.elapsed) >= raceLength) continue;
    const after = state.distance - trafficDistance(vehicle, state.elapsed + dt);
    const reach = vehicle.truck ? 8 : 4.3;
    if (
      Math.min(before, after) > reach ||
      Math.max(before, after) < -reach ||
      Math.abs(state.lane - vehicle.lane) > (vehicle.truck ? 0.48 : 0.4)
    )
      continue;
    if (state.impact === "contact" && state.elapsed - state.impactAt < 0.7)
      continue;
    const direction =
      state.lane === vehicle.lane
        ? vehicle.lane === 2
          ? -1
          : 1
        : Math.sign(state.lane - vehicle.lane);
    strike(state, "contact", direction);
    state.speed = Math.min(
      state.speed,
      vehicle.speed * (vehicle.truck ? 0.75 : 0.95),
    );
    state.lane = clamp(state.lane + direction * 0.22, 0, 2);
    hit = true;
  }
  state.elapsed += dt;
  return hit;
}

export function advanceRace(
  state: Race,
  dt: number,
  difficulty: string,
  input: RaceInput,
) {
  if (dt <= 0 || state.finish !== null) return false;
  const elapsed = state.elapsed;
  const hit = advanceDriver(state, dt, difficulty, input);
  const obstacles = raceBarriers(difficulty);
  const base = difficulty === "hard" ? 105 : difficulty === "medium" ? 96 : 83;
  state.rivals.forEach((rival, index) => {
    if (rival.finish !== null) return;
    const speed = base + index * 1.5 + 4 * Math.sin(elapsed * 0.43 + index * 2);
    const upcoming = obstacles[rival.obstacle];
    let targetLane = Math.round(rival.lane);
    if (upcoming && upcoming.at - rival.distance < base - 34 + index * 4) {
      const blocked = obstacles.filter(({ at }) => at === upcoming.at);
      const open = [0, 1, 2].filter((lane) =>
        blocked.every((obstacle) => obstacle.lane !== lane),
      );
      targetLane = open.reduce((best, lane) =>
        Math.abs(lane - rival.lane) < Math.abs(best - rival.lane) ? lane : best,
      );
    }
    const trafficAhead = traffic.filter((vehicle) => {
      const gap = trafficDistance(vehicle, rival.elapsed) - rival.distance;
      return gap > -9 && gap < 55;
    });
    if (trafficAhead.some((vehicle) => vehicle.lane === targetLane)) {
      const clear = [0, 1, 2].filter(
        (lane) =>
          trafficAhead.every((vehicle) => vehicle.lane !== lane) &&
          !obstacles.some(
            (o) =>
              o.lane === lane &&
              o.at >= rival.distance &&
              o.at - rival.distance < 48,
          ),
      );
      if (clear.length)
        targetLane = clear.reduce((a, b) =>
          Math.abs(a - rival.lane) <= Math.abs(b - rival.lane) ? a : b,
        );
    }
    advanceDriver(rival, dt, difficulty, {
      gas: rival.speed < speed,
      brake: false,
      steer: clamp((targetLane - rival.lane) * 2, -1, 1),
    });
  });
  resolveRaceContacts([state, ...state.rivals]);
  return (
    hit || (state.impact === "contact" && state.impactAt === state.elapsed)
  );
}
