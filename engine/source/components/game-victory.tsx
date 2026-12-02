"use client";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { playPath } from "@/lib/play-routing";
import { Trophy } from "lucide-react";
import { usePreferences } from "./preferences";
import { gameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import { Dialog } from "./dialog";
import "./game-polish.css";

export function GameVictory({
  message,
  soundOnly = false,
}: {
  message: string | false | null | undefined;
  soundOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const previous = useRef<string | false | null | undefined>(null);
  const { preferences, t } = usePreferences();
  const game = playPath(usePathname()).split("/")[2] ?? "";
  useEffect(() => {
    if (message && !previous.current) {
      setOpen(true);
      gameSound(game, "win", preferences.volume);
      vibrateGame(preferences.vibration, "win");
    }
    if (!message) setOpen(false);
    previous.current = message;
  }, [message, game, preferences.volume, preferences.vibration]);
  if (soundOnly) return null;
  return (
    <Dialog
      open={open && !!message}
      title={message || t("Qalib gəldin!")}
      onClose={() => setOpen(false)}
    >
      <div className="game-victory">
        <Trophy size={84} strokeWidth={1.35} aria-hidden="true" />
        <button
          className="button button-primary"
          onClick={() => setOpen(false)}
        >
          {t("Davam et")}
        </button>
      </div>
    </Dialog>
  );
}
