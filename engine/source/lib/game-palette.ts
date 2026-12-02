import type { CSSProperties } from "react";
import type { Game } from "./catalog";

type Palette = readonly [base: string, glow: string, accent: string];

const palettes: Record<Game["artwork"], Palette> = {
  "2048": ["#2c2016", "#61462e", "#ffda91"],
  memory: ["#281b31", "#542e56", "#f0bae5"],
  xo: ["#142a22", "#315542", "#b6e99b"],
  connect: ["#131f39", "#274776", "#a5d9ff"],
  quiz: ["#241b38", "#47326c", "#d9c3ff"],
  sudoku: ["#132e2e", "#20534c", "#a0e5ce"],
  block: ["#261d35", "#4f395d", "#e0bafc"],
  hangman: ["#30261e", "#584031", "#efc497"],
  sliding: ["#211d31", "#424160", "#c9b9f9"],
  naval: ["#0e263c", "#1b4e69", "#9de0f3"],
  checkers: ["#301e21", "#653d3a", "#ffc1a8"],
  chess: ["#2e2119", "#634733", "#ffd5aa"],
  solitaire: ["#102b24", "#23553d", "#b1e9bd"],
  domino: ["#122a27", "#255642", "#b0e8c8"],
  who: ["#382228", "#693b3d", "#ffd0a8"],
  mines: ["#19242e", "#334550", "#bfe1ec"],
  lights: ["#242737", "#424664", "#ffdf91"],
  code: ["#172b27", "#315044", "#a9e8a3"],
  reversi: ["#222e1c", "#425638", "#d2e99e"],
  okey: ["#122a30", "#1f5358", "#a7eedf"],
  narde: ["#321d13", "#63381f", "#ffcd91"],
  ludo: ["#102d28", "#22634f", "#f5d18a"],
  vampire: ["#190f23", "#593050", "#efabd0"],
  reaction: ["#10192e", "#253f74", "#84e9c1"],
  "ten-seconds": ["#132b32", "#1d505c", "#aae9cb"],
  race: ["#112534", "#286056", "#8aefd0"],
  estate: ["#291c28", "#684331", "#ffdb94"],
  "daily-quiz": ["#112729", "#2b5e4e", "#bef0ab"],
  golf: ["#152f30", "#376451", "#d7edaa"],
};

export function gameplayColors(artwork: Game["artwork"]): CSSProperties {
  const [base, glow, accent] = palettes[artwork];
  return {
    "--game-base": base,
    "--game-glow": glow,
    "--game-accent": accent,
  } as CSSProperties;
}
