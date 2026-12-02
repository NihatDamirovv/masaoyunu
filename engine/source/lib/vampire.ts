import type { LobbyRequest } from "./room-directory";

export const vampireMinPlayers = 4;
export const vampireMaxPlayers = 10;
export type VampireRole = "vampire" | "villager" | "doctor" | "detective";
export type VampirePhase =
  "lobby" | "night" | "discussion" | "vote" | "finished";
export type VampireTeam = "vampires" | "village";
export type VampireSeat = { code: string; token: string; player: string };
export type VampireReport = {
  phase: "night" | "vote";
  round: number;
  eliminated: string | null;
};
export type VampireMessage = {
  id: string;
  player: string;
  text: string;
};
export type VampireView = {
  code: string;
  version: number;
  host: string;
  phase: VampirePhase;
  deadline: number;
  round: number;
  players: {
    id: string;
    name: string;
    online: boolean;
    alive: boolean;
    left: boolean;
    role?: VampireRole;
  }[];
  role?: VampireRole;
  target?: string;
  investigation?: { target: string; vampire: boolean };
  report: VampireReport | null;
  messages: VampireMessage[];
  winner: VampireTeam | null;
};
export type VampireRequest =
  | LobbyRequest
  | { kind: "start" | "again"; version: number }
  | { kind: "select"; version: number; target: string }
  | { kind: "chat"; version: number; text: string }
  | { kind: "leave" };
