"use client";
import { GameVictory } from "./game-victory";
import { GameStatus } from "./game-status";
import { usePreferences } from "./preferences";

import { PlayLink as Link } from "./play-link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowLeft, ArrowDown, RotateCcw } from "lucide-react";
import { dropDisc, newConnect, type Disc } from "@/lib/games/connect";
import { Dialog } from "./dialog";
import { connectBot } from "@/lib/games/bots";
import type { GameOptions } from "@/lib/game-options";
import { SessionBar } from "./session-bar";
import { ConnectDiscSource } from "./connect-disc-source";

const names = { green: "Player 1", gold: "Player 2" };
export function ConnectGame({
  mode = "local",
  difficulty = "easy",
}: Partial<GameOptions>) {
  const { t, reduceMotion } = usePreferences();

  const [game, setGame] = useState(() => newConnect());
  const [falling, setFalling] = useState<ReturnType<typeof dropDisc>>(null);
  const [scores, setScores] = useState({ green: 0, gold: 0, draw: 0 });
  const [round, setRound] = useState(1);
  const [confirm, setConfirm] = useState(false);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  const bot = mode === "bot",
    thinking = bot && game.turn === "gold" && !game.winner && !game.draw;
  const label = (disc: Disc) =>
    bot && disc === "gold" ? t("Bot") : names[disc];
  useEffect(() => {
    if (!thinking || falling || confirm) return;
    const timeout = setTimeout(() => {
      const column = connectBot(game, difficulty);
      if (column !== null) play(column, true);
    }, 600);
    return () => clearTimeout(timeout);
  }, [game, thinking, falling, confirm, difficulty]);
  function play(column: number, automatic = false) {
    if (thinking && !automatic) return;
    if (busy.current || confirm) return;
    const result = dropDisc(game, column);
    if (!result) return;
    busy.current = true;
    setFalling(result);
    const duration = reduceMotion ? 0 : 420;
    timer.current = setTimeout(() => {
      setGame(result.state);
      setFalling(null);
      busy.current = false;
      if (result.state.winner)
        setScores((s) => ({
          ...s,
          [result.state.winner!]: s[result.state.winner!] + 1,
        }));
      else if (result.state.draw)
        setScores((s) => ({ ...s, draw: s.draw + 1 }));
    }, duration);
  }
  function restart(reset: boolean) {
    if (timer.current) clearTimeout(timer.current);
    busy.current = false;
    setFalling(null);
    const nextRound = reset ? 1 : round + 1;
    setGame(newConnect(nextRound % 2 ? "green" : "gold"));
    setRound(nextRound);
    if (reset) setScores({ green: 0, gold: 0, draw: 0 });
  }
  const done = game.winner || game.draw;
  return (
    <section className="solo-page m3-game">
      <SessionBar id="connect-4" mode={mode} difficulty={difficulty} />
      <Link className="back-link" href="/oyna">
        <ArrowLeft size={17} /> {t("Bütün oyunlar")}{" "}
      </Link>
      <div className="solo-heading">
        <div>
          <span className="eyebrow">{t("DÖRD DAŞ. BİR QƏLƏBƏ.")}</span>
          <h1>Connect 4</h1>
          <GameVictory
            message={
              !!game.winner &&
              (!bot || game.winner === "green") &&
              t("{0} qalib gəldi!", [label(game.winner)])
            }
          />

          <p>{t("Sütunu seç, daşını burax. Dördünü bir sıraya düz!")}</p>
        </div>
        <span className="solo-mode">{t("Eyni telefonda · 2 nəfər")}</span>
      </div>
      <div className="solo-layout">
        <div className="solo-surface connect-surface">
          <GameStatus className="connect-status">
            <span>
              {t("Raund")} {round}
            </span>
            <h2>
              {game.winner
                ? t("{0} qalib gəldi!", [label(game.winner)])
                : game.draw
                  ? t("Heç-heçə!")
                  : thinking
                    ? t("Bot düşünür…")
                    : t("{0}, növbə səndədir", [label(game.turn)])}
            </h2>
            <p>
              {falling
                ? t("Daş yerinə düşür…")
                : done
                  ? t("Yeni raundda başlayan rəng dəyişir.")
                  : t("Yuxarıdakı oxlardan birini seç.")}
            </p>
          </GameStatus>
          <div className={`connect-playfield turn-${game.turn}`}>
            <ConnectDiscSource
              disc={game.turn}
              locked={!!done || !!falling || thinking || confirm}
              drop={play}
            />
            <div
              className="connect-column-controls"
              aria-label={t("Sütun seçimi")}
            >
              {Array.from({ length: 7 }, (_, c) => (
                <button
                  key={c}
                  data-connect-column={c}
                  aria-label={t("{0}-ci sütuna daş at", [c + 1])}
                  disabled={!!done || !!falling || !!game.board[c] || thinking}
                  onClick={() => play(c)}
                >
                  <ArrowDown size={22} />
                </button>
              ))}
            </div>
            <div
              className="connect-grid"
              role="group"
              aria-label={t("Connect 4 taxtası")}
            >
              {game.board.map((disc, i) => (
                <div
                  key={i}
                  data-connect-column={i % 7}
                  className={`connect-hole ${game.line.includes(i) ? "winning-hole" : ""}`}
                  aria-label={t("Sıra {0}, sütun {1}: {2}", [
                    Math.floor(i / 7) + 1,
                    (i % 7) + 1,
                    disc ? t(names[disc]) : t("boş"),
                  ])}
                >
                  {disc && <span className={`connect-disc disc-${disc}`} />}
                  {falling?.index === i && (
                    <span
                      className={`connect-disc disc-${falling.disc} disc-falling`}
                      style={
                        { "--drop-rows": falling.row + 1 } as CSSProperties
                      }
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
          <div className="connect-scoreboard" aria-label={t("Görüş hesabı")}>
            {(["green", "draw", "gold"] as const).map((key) => (
              <div key={key}>
                <span>{key === "draw" ? t("Heç-heçə") : label(key)}</span>
                <strong>{scores[key]}</strong>
              </div>
            ))}
          </div>
          <div className="connect-actions">
            {done && (
              <button
                className="button button-primary"
                onClick={() => restart(false)}
              >
                {t("Növbəti raund")}{" "}
              </button>
            )}
            <button
              className="button button-light"
              onClick={() => setConfirm(true)}
            >
              <RotateCcw size={17} /> {t("Görüşü sıfırla")}{" "}
            </button>
          </div>
        </div>
        <aside className="solo-guide">
          <span className="eyebrow">{t("NECƏ OYNANIR?")}</span>
          <h2>{t("Bir gediş sonrasını düşün.")}</h2>
          <ol>
            <li>{t("Yaşıl və sarı növbə ilə oynayır.")}</li>
            <li>{t("Sütunu seçəndə daş ən aşağı boş yerə düşür.")}</li>
            <li>{t("Üfüqi, şaquli və ya diaqonal dörd daşını birləşdir.")}</li>
            <li>
              {t(
                "Dolu sütuna daş atmaq olmur. Taxta dolarsa və qalib yoxdursa, heç-heçədir.",
              )}{" "}
            </li>
          </ol>
          <p className="muted">
            {t(
              "İki nəfər eyni telefonda oynayır. Görüş hesabı səhifə yenilənənədək saxlanır.",
            )}{" "}
          </p>
        </aside>
      </div>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("Görüş sıfırlansın?")}
      >
        <p>{t("Cari taxta və bütün raundların hesabı sıfırlanacaq.")}</p>
        <div className="solo-dialog-actions">
          <button
            className="button button-light"
            onClick={() => setConfirm(false)}
          >
            {t("Davam et")}{" "}
          </button>
          <button
            className="button button-primary"
            onClick={() => {
              restart(true);
              setConfirm(false);
            }}
          >
            {t("Sıfırla")}{" "}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
