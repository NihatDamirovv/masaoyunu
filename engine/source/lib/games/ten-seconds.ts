export const tenSecondsTarget = 10_000;
export const tenSecondsRule = "Saniyəölçəni 10,00 saniyədə saxla.";

export function tenSecondsHundredths(elapsed: number) {
  return Math.round(elapsed / 10);
}

export type TenSecondsBoard = {
  startsAt: number;
  elapsed: number | null;
  outcome: "playing" | "won" | "lost";
};

export function stopTenSeconds(board: TenSecondsBoard, now: number): TenSecondsBoard | null {
  if (board.outcome !== "playing" || !Number.isFinite(now) || now < board.startsAt) return null;
  const elapsed = Math.floor(now - board.startsAt);
  const outcome = tenSecondsHundredths(elapsed) === tenSecondsHundredths(tenSecondsTarget) ? "won" : "lost";
  return { ...board, elapsed, outcome };
}
