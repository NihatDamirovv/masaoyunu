import type { Difficulty } from "./games/bots";
export function selectedDifficulty(search: string): Difficulty {
  const v = new URLSearchParams(search).get("difficulty");
  return v === "medium" || v === "hard" ? v : "easy";
}
