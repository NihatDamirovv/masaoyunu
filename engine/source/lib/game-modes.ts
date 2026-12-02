export type Mode = "solo" | "local" | "online" | "bot";
export type ModeConfig = {
  id: Mode;
  available: boolean;
  href?: string;
  difficulty: boolean;
};
const solo = (id: string): ModeConfig => ({
  id: "solo",
  available: true,
  href: `/oyna/${id}`,
  difficulty: [
    "block-master",
    "hangman",
    "sliding-puzzle",
    "mines",
    "lights",
    "code-breaker",
    "solitaire",
    "naval",
    "sudoku",
    "race",
  ].includes(id),
});
const local = (id: string): ModeConfig => ({
  id: "local",
  available: true,
  href: `/oyna/${id}`,
  difficulty: false,
});
const bot = (id: string): ModeConfig => ({
  id: "bot",
  available: true,
  href: `/oyna/${id}?mode=bot`,
  difficulty: true,
});
const online = (id: string): ModeConfig => ({
  id: "online",
  available: true,
  href: `/oyna/${id}/online`,
  difficulty: false,
});
export const gameModes: Record<string, readonly ModeConfig[]> = {
  "ten-seconds": [solo("ten-seconds")],
  golf: [solo("golf"), bot("golf"), { ...local("golf"), href: "/oyna/golf?mode=local" }, online("golf")],
  race: [solo("race"), online("race")],
  estate: [bot("estate"), { ...local("estate"), href: "/oyna/estate?mode=local" }],
  "daily-quiz": [solo("daily-quiz")],
  reaction: [solo("reaction")],
  vampire: [online("vampire")],
  xo: [
    bot("xo"),
    local("xo"),
    {
      id: "online",
      available: true,
      href: "/oyna/xo/online",
      difficulty: false,
    },
  ],
  "2048": [solo("2048")],
  memory: [
    bot("memory"),
    { ...local("memory"), href: "/oyna/memory?mode=local" },
    solo("memory"),
  ],
  "connect-4": [
    bot("connect-4"),
    local("connect-4"),
    {
      id: "online",
      available: true,
      href: "/oyna/connect-4/online",
      difficulty: false,
    },
  ],
  quiz: [
    { id: "online", available: true, href: "/oyna/quiz", difficulty: false },
  ],
  "block-master": [solo("block-master")],
  hangman: [solo("hangman")],
  "sliding-puzzle": [solo("sliding-puzzle")],
  checkers: [
    bot("checkers"),
    { ...local("checkers"), href: "/oyna/checkers?mode=local" },
    online("checkers"),
  ],
  "who-am-i": [local("who-am-i")],
  mines: [solo("mines")],
  lights: [solo("lights")],
  "code-breaker": [solo("code-breaker")],
  reversi: [
    bot("reversi"),
    { ...local("reversi"), href: "/oyna/reversi?mode=local" },
  ],
  "okey-101": [bot("okey-101")],
  ludo: [
    bot("ludo"),
    { ...local("ludo"), href: "/oyna/ludo?mode=local" },
    online("ludo"),
  ],
  narde: [
    bot("narde"),
    { ...local("narde"), href: "/oyna/narde?mode=local" },
    {
      id: "online",
      available: true,
      href: "/oyna/narde/online",
      difficulty: false,
    },
  ],
  domino: [
    bot("domino"),
    {
      id: "online",
      available: true,
      href: "/oyna/domino/online",
      difficulty: false,
    },
  ],
  solitaire: [solo("solitaire")],
  chess: [
    bot("chess"),
    { ...local("chess"), href: "/oyna/chess?mode=local" },
    online("chess"),
  ],
  naval: [solo("naval"), online("naval")],
  sudoku: [solo("sudoku")],
};
export function hasMode(id: string, mode: Mode) {
  return gameModes[id]?.some((m) => m.id === mode) ?? false;
}
export function modeHref(id: string, mode: Mode, difficulty?: string) {
  const href = gameModes[id]?.find((m) => m.id === mode && m.available)?.href;
  return href &&
    gameModes[id]?.find((m) => m.id === mode)?.difficulty &&
    difficulty
    ? `${href}${href.includes("?") ? "&" : "?"}difficulty=${encodeURIComponent(difficulty)}`
    : href;
}
