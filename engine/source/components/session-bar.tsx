"use client";
import { PlayLink as Link } from "./play-link";
import { ArrowLeft, Bot, Users, User } from "lucide-react";
import { usePreferences } from "./preferences";
import type { GameOptions } from "@/lib/game-options";
import { games } from "@/lib/catalog";
export function SessionBar({
  id,
  mode,
  difficulty,
}: GameOptions & { id: string }) {
  const { t } = usePreferences();
  const game = games.find((g) => g.id === id)!;
  const Icon = mode === "bot" ? Bot : mode === "local" ? Users : User;
  return (
    <div className="m3-session">
      <Link href={`/oyna/${id}/secim`}>
        <ArrowLeft size={17} />
        {t("Rejim seçimi")}
      </Link>
      <div>
        <h1>{t(game.name)}</h1>
        <span>
          <Icon size={15} />
          {t(
            mode === "bot"
              ? "Botla oyna"
              : mode === "local"
                ? "Eyni telefonda · 2 nəfər"
                : "Tək oyna",
          )}
          {mode === "bot" && (
            <>
              {" "}
              · {t({ easy: "Asan", medium: "Orta", hard: "Çətin" }[difficulty])}
            </>
          )}
        </span>
      </div>
    </div>
  );
}
