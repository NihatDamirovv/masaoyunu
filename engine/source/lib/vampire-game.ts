const randomInt = (limit: number) => Math.floor(Math.random() * limit);
import type {
  VampireMessage,
  VampirePhase,
  VampireReport,
  VampireRole,
  VampireTeam,
  VampireView,
} from "./vampire";

type Investigation = NonNullable<VampireView["investigation"]>;
export type VampirePlayer = {
  id: string;
  guest: string;
  token: string;
  name: string;
  socket: string | null;
  alive: boolean;
  left: boolean;
  role?: VampireRole;
  investigation?: Investigation;
  target?: string;
};
export type VampireRoom = {
  code: string;
  tenant: string | null;
  listed: boolean;
  touched: number;
  host: string;
  phase: VampirePhase;
  version: number;
  deadline: number;
  round: number;
  players: VampirePlayer[];
  winner: VampireTeam | null;
  report: VampireReport | null;
  messages: VampireMessage[];
};

export function dealRoles(count: number, draw = randomInt): VampireRole[] {
  const roles: VampireRole[] = ["vampire"];
  if (count >= 7) roles.push("vampire");
  if (count >= 5) roles.push("doctor", "detective");
  while (roles.length < count) roles.push("villager");
  for (let i = roles.length - 1; i > 0; i--) {
    const j = draw(i + 1);
    [roles[j], roles[i]] = [roles[i], roles[j]];
  }
  return roles;
}

export function vampireTarget(
  phase: VampirePhase,
  player: VampirePlayer,
  target: VampirePlayer,
) {
  if (!player.alive || !target.alive) return false;
  if (phase === "vote") return player.id !== target.id;
  if (phase !== "night") return false;
  switch (player.role) {
    case "vampire":
      return target.role !== "vampire";
    case "doctor":
      return true;
    case "detective":
      return player.id !== target.id;
    default:
      return false;
  }
}

function uniqueLeader(targets: string[]) {
  const counts = new Map<string, number>();
  for (const target of targets)
    counts.set(target, (counts.get(target) ?? 0) + 1);
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return ranked[0] && ranked[0][1] !== ranked[1]?.[1] ? ranked[0][0] : null;
}

function choices(room: VampireRoom) {
  return room.players.flatMap((player) => {
    if (!player.target) return [];
    const target = room.players.find((person) => person.id === player.target);
    return target && vampireTarget(room.phase, player, target)
      ? [{ player, target }]
      : [];
  });
}

export function vampireOutcome(room: VampireRoom): VampireTeam | null {
  const alive = room.players.filter((player) => player.alive);
  const vampires = alive.filter((player) => player.role === "vampire").length;
  if (!vampires) return "village";
  return vampires * 2 >= alive.length ? "vampires" : null;
}

export function resolveVampireRound(room: VampireRoom) {
  const phase = room.phase;
  if (phase !== "night" && phase !== "vote") return;
  const selected = choices(room);
  let eliminated: string | null;
  if (phase === "night") {
    const attacks = selected.filter(({ player }) => player.role === "vampire");
    const protectedPlayer = selected.find(
      ({ player }) => player.role === "doctor",
    );
    const investigator = selected.find(
      ({ player }) => player.role === "detective",
    );
    if (investigator) {
      const { player, target } = investigator;
      player.investigation = {
        target: target.id,
        vampire: target.role === "vampire",
      };
    }
    eliminated = uniqueLeader(attacks.map(({ target }) => target.id));
    if (eliminated === protectedPlayer?.target.id) eliminated = null;
  } else {
    eliminated = uniqueLeader(selected.map(({ target }) => target.id));
  }
  for (const player of room.players) {
    if (player.id === eliminated) player.alive = false;
    delete player.target;
  }
  room.report = { phase, round: room.round, eliminated };
}

export function vampireView(
  room: VampireRoom,
  viewer: VampirePlayer,
): VampireView {
  return {
    code: room.code,
    version: room.version,
    host: room.host,
    phase: room.phase,
    deadline: room.deadline,
    round: room.round,
    players: room.players.map((player) => ({
      id: player.id,
      name: player.name,
      online: !!player.socket,
      alive: player.alive,
      left: player.left,
      role:
        room.phase === "finished" ||
        (viewer.role === "vampire" && player.role === "vampire")
          ? player.role
          : undefined,
    })),
    role: viewer.role,
    target: viewer.target,
    investigation: viewer.investigation,
    report: room.report,
    messages: room.messages,
    winner: room.winner,
  };
}
