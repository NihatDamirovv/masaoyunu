"use client";
import { GameVictory } from "./game-victory";
import { GameStatus } from "./game-status";
import { usePreferences } from "./preferences";

import { PlayLink as Link } from "./play-link";
import { useEffect, useReducer, useState } from "react";
import { xoBot } from "@/lib/games/bots";
import type { GameOptions } from "@/lib/game-options";
import { SessionBar } from "./session-bar";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Flag,
  HelpCircle,
  RotateCcw,
  Smartphone,
  Sparkles,
  Trophy,
  Users,
} from "lucide-react";
import { createMatch, getOutcome, matchReducer } from "@/lib/games/xo";
import { Dialog } from "./dialog";
import { MarkShape } from "./game-art";

export function XoGame({
  mode = "local",
  difficulty = "easy",
}: Partial<GameOptions>) {
  const { t } = usePreferences();

  const [match, dispatch] = useReducer(matchReducer, undefined, createMatch);
  const [names, setNames] = useState({ X: "", O: "" });
  const [rulesOpen, setRulesOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const outcome = getOutcome(match.board);
  const moves = match.board.filter(Boolean).length;
  const bot = mode === "bot",
    thinking = bot && match.turn === "O" && !outcome.winner;
  useEffect(() => {
    if (!thinking || resetOpen || rulesOpen) return;
    const timer = setTimeout(() => {
      const index = xoBot(match.board, "O", difficulty);
      if (index !== null) dispatch({ type: "move", index });
    }, 600);
    return () => clearTimeout(timer);
  }, [match, thinking, difficulty, resetOpen, rulesOpen]);
  const displayName = (mark: "X" | "O") =>
    bot && mark === "O"
      ? t("Bot")
      : names[mark].trim() || (mark === "X" ? "Player 1" : "Player 2");
  const status =
    outcome.winner === "draw"
      ? t("Dostluq qazandı!")
      : outcome.winner
        ? t("{0} qalib gəldi!", [displayName(outcome.winner)])
        : thinking
          ? t("Bot düşünür…")
          : t("{0}, növbə səndədir", [displayName(match.turn)]);

  return (
    <div className="xo-page m3-game m3-xo">
      <GameVictory
        message={
          !!outcome.winner &&
          outcome.winner !== "draw" &&
          (!bot || outcome.winner === "X") &&
          t("{0} qalib gəldi!", [displayName(outcome.winner)])
        }
      />
      <SessionBar id="xo" mode={mode} difficulty={difficulty} />
      <Link href="/oyna" className="back-link">
        <ArrowLeft size={17} />
        {t("Oyunlara qayıt")}{" "}
      </Link>
      <div className="game-page-heading">
        <div>
          <span className="section-kicker">
            {t("KLASSİKA HƏMİŞƏ DƏBDƏDİR")}
          </span>
          <h1>
            {t("Bir X. Bir O.")}
            <span className="heading-dot"> {t("Bir də sən.")}</span>
          </h1>
          <p>{t("Telefonu ortaya qoyun. Kiçik rəqabət başlasın.")}</p>
        </div>
        <button
          className="button button-secondary rules-button"
          onClick={() => setRulesOpen(true)}
        >
          <HelpCircle size={17} />
          {t("Qaydalar")}{" "}
        </button>
      </div>
      <div className="online-mode-banner">
        <div>
          <strong>{t("Dostun öz telefonundan oynasın?")}</strong>
          <p>{t("Otaq yarat və kodu paylaş.")}</p>
        </div>
        <Link href="/oyna/xo/online" className="button button-primary">
          {t("Onlayn oyna")} <ArrowRight size={17} />
        </Link>
      </div>
      <div className="xo-layout">
        <aside className="match-sidebar">
          <section className="players-panel">
            <div className="panel-heading">
              <Users size={18} />
              <h2>{t("Masadakı oyunçular")}</h2>
            </div>
            <p>{t("Adlarınızı yazın, oyun sizinki olsun.")}</p>
            {(["X", "O"] as const).map((mark) => (
              <label
                className={`player-input player-${mark.toLowerCase()}`}
                key={mark}
              >
                <span className="player-symbol">
                  <MarkShape mark={mark} />
                </span>
                <span className="player-field">
                  <span>
                    {mark === "X" ? t("Birinci oyunçu") : t("İkinci oyunçu")}
                  </span>
                  <input
                    maxLength={18}
                    aria-label={t("{0} oyunçusunun adı", [mark])}
                    placeholder={
                      mark === "X" ? t("Sənin adın") : t("Dostunun adı")
                    }
                    value={bot && mark === "O" ? t("Bot") : names[mark]}
                    readOnly={bot && mark === "O"}
                    onChange={(event) =>
                      setNames({ ...names, [mark]: event.target.value })
                    }
                  />
                </span>
              </label>
            ))}
            <div className="device-note">
              <Smartphone size={15} />
              {t("Eyni telefonda, növbə ilə")}{" "}
            </div>
          </section>
          <section className="score-panel">
            <div className="panel-heading">
              <Trophy size={18} />
              <h2>{t("Bu görüşün hesabı")}</h2>
            </div>
            <div className="scoreboard">
              <div className="score-x">
                <span>X</span>
                <strong>{match.scores.X}</strong>
                <small>{t("Qələbə")}</small>
              </div>
              <div>
                <span>=</span>
                <strong>{match.scores.draw}</strong>
                <small>{t("Heç-heçə")}</small>
              </div>
              <div className="score-o">
                <span>O</span>
                <strong>{match.scores.O}</strong>
                <small>{t("Qələbə")}</small>
              </div>
            </div>
            <button className="reset-match" onClick={() => setResetOpen(true)}>
              <RotateCcw size={14} />
              {t("Görüşü sıfırla")}{" "}
            </button>
          </section>
          <div className="match-tip">
            <Sparkles size={19} />
            <p>
              <strong>{t("Balaca bir ipucu")}</strong>
              {t(
                "Mərkəz yaxşı başlanğıcdır. Amma dostunun növbəti gedişini də unutma!",
              )}{" "}
            </p>
          </div>
        </aside>
        <section
          className={`play-panel ${outcome.winner ? "round-finished" : ""}`}
          aria-label={t("XO oyun sahəsi")}
        >
          <div className="play-panel-top">
            <span className="round-label">
              <span className="status-dot" />
              {t("Raund")} {match.round}
            </span>
            <span>
              {moves} {t("/ 9 gediş")}
            </span>
          </div>
          <GameStatus className="turn-status">
            {outcome.winner ? (
              <span className="result-icon">
                {outcome.winner === "draw" ? (
                  <Users size={26} />
                ) : (
                  <Trophy size={26} />
                )}
              </span>
            ) : (
              <span className={`turn-symbol turn-${match.turn.toLowerCase()}`}>
                <MarkShape mark={match.turn} />
              </span>
            )}
            <h2>{status}</h2>
            <p>
              {outcome.winner === "draw"
                ? t("Bu dəfə bərabərsiniz. Bir raund da?")
                : outcome.winner
                  ? t("Gözəl gediş! Cavab raunduna hazırsınız?")
                  : t("Boş xanaya toxun və öz işarəni yerləşdir.")}
            </p>
          </GameStatus>
          <div
            className="xo-board"
            role="group"
            aria-label={t("3 sıra və 3 sütundan ibarət XO taxtası")}
          >
            {match.board.map((cell, index) => (
              <button
                className={`xo-cell ${cell ? `cell-${cell.toLowerCase()}` : ""} ${outcome.line.includes(index) ? "winning-cell" : ""}`}
                key={index}
                disabled={!!cell || !!outcome.winner || thinking}
                aria-label={t("Sıra {0}, sütun {1}: {2}", [
                  Math.floor(index / 3) + 1,
                  (index % 3) + 1,
                  cell ?? t("boş"),
                ])}
                onClick={() => dispatch({ type: "move", index })}
              >
                {cell && <MarkShape mark={cell} />}
                {!cell && !outcome.winner && (
                  <span className="cell-preview">
                    <MarkShape mark={match.turn} />
                  </span>
                )}
              </button>
            ))}
          </div>
          <div className="board-controls">
            {outcome.winner ? (
              <button
                className="button button-primary"
                onClick={() => dispatch({ type: "next-round" })}
              >
                {t("Növbəti raund")} <ArrowRight size={18} />
              </button>
            ) : (
              <button
                className="button button-secondary"
                disabled={moves === 0}
                onClick={() => dispatch({ type: "restart-round" })}
              >
                <RotateCcw size={16} />
                {t("Raundu yenidən başlat")}{" "}
              </button>
            )}
          </div>
          <div className="board-footnote">
            <Check size={13} />
            {t("Üç işarəni bir sıraya düz, qalib ol.")}{" "}
          </div>
        </section>
      </div>
      <p className="local-match-note">
        <Flag size={14} />
        {t(
          "Bu görüşün hesabı səhifə açıq olduğu müddətdə saxlanılır. Bu oyunda hədiyyə kampaniyası aktiv deyil.",
        )}{" "}
      </p>
      <Dialog
        open={rulesOpen}
        onClose={() => setRulesOpen(false)}
        title={t("XO necə oynanır?")}
      >
        <ol className="rules-list">
          <li>
            {t(
              "İki oyunçu eyni telefonda növbə ilə oynayır. İlk raundu X başlayır.",
            )}{" "}
          </li>
          <li>
            {t(
              "Növbən çatanda boş xanaya toxun. Dolu xanaya gediş etmək olmaz.",
            )}{" "}
          </li>
          <li>
            {t(
              "Öz işarəndən üçünü üfüqi, şaquli və ya diaqonal sıraya düzərək qalib gəl.",
            )}{" "}
          </li>
          <li>
            {t("Bütün xanalar dolub, qalib yoxdursa, nəticə heç-heçədir.")}
          </li>
          <li>
            {t(
              "Hər yeni raundda başlayan oyunçu dəyişir. Qələbələr görüş hesabında toplanır.",
            )}{" "}
          </li>
        </ol>
        <button
          className="button button-primary full-width"
          onClick={() => setRulesOpen(false)}
        >
          {t("Aydındır, oynayaq")} <Check size={17} />
        </button>
      </Dialog>
      <Dialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title={t("Yeni görüş başlasın?")}
      >
        <p className="muted">
          {t(
            "Hazırkı oyun və bütün raundların hesabı sıfırlanacaq. Oyunçu adları qalacaq.",
          )}{" "}
        </p>
        <div className="dialog-actions">
          <button
            className="button button-secondary"
            onClick={() => setResetOpen(false)}
          >
            {t("Davam edək")}{" "}
          </button>
          <button
            className="button button-primary"
            onClick={() => {
              dispatch({ type: "reset-match" });
              setResetOpen(false);
            }}
          >
            {t("Yeni görüş")}{" "}
          </button>
        </div>
      </Dialog>
    </div>
  );
}
