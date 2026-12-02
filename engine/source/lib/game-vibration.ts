import { useEffect, useRef } from "react";

const patterns = {
  tap: 10,
  piece: 16,
  dice: [10, 30, 14],
  flag: 19,
  hit: [25, 35, 26],
  capture: [18, 24, 24],
  clear: [12, 28, 32],
  win: [24, 45, 32],
};

export function vibrateGame(enabled: boolean, event: keyof typeof patterns) {
  if (
    enabled &&
    typeof navigator !== "undefined" &&
    typeof navigator.vibrate === "function"
  )
    navigator.vibrate(patterns[event]);
}
export function useBoardVibration(
  enabled: boolean,
  state: { moves: number; cells: number[]; outcome: string } | null | undefined,
) {
  const observed = useRef<{ moves: number; remaining: number } | null>(null);
  useEffect(() => {
    const previous = observed.current;
    if (!state) {
      observed.current = null;
      return;
    }
    const remaining = state.cells.filter(Boolean).length;
    observed.current = { moves: state.moves, remaining };
    if (previous && state.moves > previous.moves && state.outcome === "playing")
      vibrateGame(
        enabled,
        remaining < previous.remaining ? "capture" : "piece",
      );
  }, [enabled, state]);
}
