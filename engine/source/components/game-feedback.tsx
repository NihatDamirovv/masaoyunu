"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { playPath } from "@/lib/play-routing";
import { usePreferences } from "./preferences";
import { gameSound, unlockGameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";

const tapVibration = new Set(["xo", "connect-4", "reversi", "lights", "okey-101", "ten-seconds"]);
const moveAnimations: Record<string, [Keyframe, number]> = {
  memory: [{ scale: ".95", filter: "brightness(1.18)" }, 210],
  xo: [{ scale: ".88" }, 160],
  "connect-4": [{ translate: "0 2px" }, 180],
  quiz: [{ filter: "brightness(1.32)" }, 200],
  sudoku: [{ filter: "brightness(1.22)" }, 140],
  "block-master": [{ filter: "brightness(1.35)" }, 155],
  hangman: [{ scale: ".86", filter: "brightness(1.12)" }, 160],
  "sliding-puzzle": [{ scale: ".96" }, 165],
  naval: [{ filter: "brightness(1.24)" }, 180],
  checkers: [{ filter: "brightness(1.2)" }, 180],
  chess: [{ filter: "brightness(1.17)" }, 150],
  solitaire: [{ filter: "brightness(1.18)" }, 215],
  "who-am-i": [{ scale: ".94" }, 170],
  mines: [{ scale: ".94", filter: "brightness(1.1)" }, 145],
  lights: [{ filter: "brightness(1.45)" }, 200],
  "code-breaker": [{ scale: "1.07", filter: "brightness(1.19)" }, 165],
  reversi: [{ filter: "brightness(1.24)" }, 170],
  "okey-101": [{ scale: ".96" }, 185],
};

export function GameFeedback() {
  const { preferences, reduceMotion } = usePreferences();
  const path = playPath(usePathname());
  useEffect(() => {
    if (!path.startsWith("/oyna/")) return;
    const game = path.split("/")[2];
    const unlock = () => {
      if (preferences.volume > 0) unlockGameSound();
    };
    const feedback = (event: MouseEvent) => {
      if (path.endsWith("/secim") || !(event.target instanceof Element)) return;
      const control = event.target.closest<HTMLButtonElement>(
        "main button:not(:disabled)",
      );
      if (
        !control ||
        control.closest(
          "header,dialog,nav,.room-browser,.room-waiting,.dm-toolbar,.nd-control-bar,.game-victory,.reaction-surface,.race-controls,.estate-center",
        )
      )
        return;
      if (tapVibration.has(game)) vibrateGame(preferences.vibration, "tap");
      if (
        game !== "2048" && game !== "block-master" && game !== "sliding-puzzle" &&
        !control.closest(".dm-room,.nd-immersive,.ludo-page,[data-sea-fire]")
      )
        gameSound(game, "move", preferences.volume);
      const animation = moveAnimations[game];
      if (!reduceMotion && animation && !control.closest("[data-sea-fire]")) {
        const [pressed, duration] = animation;
        control.animate([{}, pressed, {}], { duration, easing: "ease-out" });
      }
    };
    document.addEventListener("pointerdown", unlock, { passive: true });
    document.addEventListener("pointerup", unlock, { passive: true });
    document.addEventListener("keydown", unlock);
    document.addEventListener("click", feedback, true);
    return () => {
      document.removeEventListener("pointerdown", unlock);
      document.removeEventListener("pointerup", unlock);
      document.removeEventListener("keydown", unlock);
      document.removeEventListener("click", feedback, true);
    };
  }, [path, preferences.volume, preferences.vibration, reduceMotion]);
  return null;
}
