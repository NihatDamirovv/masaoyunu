"use client";
import { GameVictory } from "./game-victory";
import { useEffect, useReducer, useRef, useState, type CSSProperties } from "react";
import { vibrateGame } from "@/lib/game-vibration";
import { Check, Layers2, RotateCcw, Play } from "lucide-react";
import { usePreferences } from "./preferences";
import { SessionBar } from "./session-bar";
import { GameStatus } from "./game-status";
import { Dialog } from "./dialog";
import { createMemory, memoryReducer } from "@/lib/games/memory";
import { memoryBot } from "@/lib/games/bots";
import { memoryDeck } from "@/lib/games/tiles";
import type { GameOptions } from "@/lib/game-options";
const boardSizes = [
  { columns: 4, rows: 4 },
  { columns: 6, rows: 4 },
  { columns: 6, rows: 6 },
  { columns: 8, rows: 8 },
  { columns: 16, rows: 6 },
] as const;
const cardNames = [
  "Alma", "Çətir", "Kəpənək", "Gitara", "Zebra", "Kruassan", "Kaktus", "Avtobus",
  "Balıq", "Basketbol topu", "Dondurma", "Qurbağa", "Velosiped", "Günəbaxan",
  "Çaydan", "Limon", "Kamera", "Qarpız", "Dəniz qabığı", "Zəngli saat",
  "Tısbağa", "Yerkökü", "Göbələk", "Hədiyyə qutusu", "Banan", "Futbol topu",
  "Bayquş", "Asma qıfıl", "Şir", "Ponçik", "Parabüzən", "Qulaqlıq",
  "Ananas", "Yağış çəkməsi", "Flaminqo", "Brokkoli", "Üzüm", "Şam",
  "Balqabaq", "Diş fırçası", "Süd qutusu", "Səkkizayaq", "Çiyələk",
  "Yanğın hidrantı", "Ördək", "Avokado", "Acı bibər", "Monstera yarpağı",
];
export function MemoryGame({ mode, difficulty }: GameOptions) {
  const { t, reduceMotion, preferences } = usePreferences();
  const [state, dispatch] = useReducer(memoryReducer, undefined, () =>
    createMemory(mode, difficulty),
  );
  const [names, setNames] = useState(["", ""]),
    [confirm, setConfirm] = useState(false);
  const [sizeIndex, setSizeIndex] = useState(0);
  const [pendingSize, setPendingSize] = useState<number | null>(null);
  const { columns, rows } = boardSizes[sizeIndex];
  const pairs = (columns * rows) / 2;
  const previousMatched = useRef(0);
  useEffect(() => {
    if (state.matched.length > previousMatched.current && state.matched.length < state.deck.length)
      vibrateGame(preferences.vibration, "clear");
    previousMatched.current = state.matched.length;
  }, [state.matched.length, state.deck.length, preferences.vibration]);
  const started = state.deck.length > 0;
  const done = started && state.matched.length === state.deck.length,
    thinking = mode === "bot" && state.turn === 1 && !done;
  const name = (side: number) =>
    mode === "bot"
      ? t(side === 1 ? "Bot" : "Sən")
      : names[side].trim() ||
        "Player " + (side + 1);
  useEffect(() => {
    if (state.open.length !== 2 || confirm) return;
    const pair = state.deck[state.open[0]] === state.deck[state.open[1]];
    const timeout = setTimeout(
      () => dispatch({ type: "resolve" }),
      pair ? (reduceMotion ? 180 : 550) : 1200,
    );
    return () => clearTimeout(timeout);
  }, [state, confirm, reduceMotion]);
  useEffect(() => {
    if (!thinking || !started || state.open.length === 2 || confirm) return;
    const timeout = setTimeout(() => {
      const available = state.deck
        .map((_, i) => i)
        .filter((i) => !state.matched.includes(i));
      const index = memoryBot(
        state.seen,
        available,
        state.open.map((i) => ({ index: i, value: state.deck[i] })),
      );
      if (index !== null) dispatch({ type: "flip", index, actor: 1 });
    }, 650);
    return () => clearTimeout(timeout);
  }, [state, thinking, started, confirm]);
  function start() {
    const nextIndex = pendingSize ?? sizeIndex;
    const next = boardSizes[nextIndex];
    dispatch({
      type: "start",
      deck: memoryDeck(
        Math.random,
        (next.columns * next.rows) / 2,
        Math.min(next.columns * next.rows, cardNames.length),
      ),
    });
    setSizeIndex(nextIndex);
    setPendingSize(null);
    setConfirm(false);
  }
  function closeConfirmation() {
    setConfirm(false);
    setPendingSize(null);
  }
  const winner =
    state.scores[0] === state.scores[1]
      ? null
      : state.scores[0] > state.scores[1]
        ? 0
        : 1;
  return (
    <section className="solo-page m3-game m3-memory">
      <GameVictory
        message={
          done &&
          (mode === "solo"
            ? t("Qalib gəldin!")
            : winner !== null &&
              (mode !== "bot" || winner === 0) &&
              t("{0} qalib gəldi!", [name(winner)]))
        }
      />

      <SessionBar id="memory" mode={mode} difficulty={difficulty} />
      {mode === "local" && (
        <div className="m3-players">
          {[0, 1].map((side) => (
            <label key={side}>
              {"Player " + (side + 1)}
              <input
                maxLength={18}
                placeholder={t(side === 0 ? "Sənin adın" : "Dostunun adı")}
                value={names[side]}
                onChange={(e) =>
                  setNames((previous) =>
                    previous.map((value, i) =>
                      i === side ? e.target.value : value,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
      )}
      <div className="solo-surface">
        <label className="memory-board-size">
          <span>{t("Taxtanın ölçüsü")}</span>
          <select
            value={sizeIndex}
            onChange={(event) => {
              const index = Number(event.target.value);
              if (!started || done) {
                setSizeIndex(index);
                if (done) dispatch({ type: "start", deck: [] });
                return;
              }
              setPendingSize(index);
              setConfirm(true);
            }}
          >
            {boardSizes.map(({ columns, rows }, index) => (
              <option key={index} value={index}>
                {columns} × {rows} · {columns * rows}
              </option>
            ))}
          </select>
        </label>
        <div className="solo-stats">
          <span>
            {t("Cəhd")}
            <strong>{state.attempts}</strong>
          </span>
          <span>
            {t("Tapılan cüt")}
            <strong>
              {state.matched.length / 2} / {pairs}
            </strong>
          </span>
          <button
            className="button button-light"
            onClick={() => (started ? setConfirm(true) : start())}
          >
            <RotateCcw size={17} />
            {t(started ? "Yenidən" : "Başla")}
          </button>
        </div>
        {!started ? (
          <div className="solo-welcome">
            <span aria-hidden="true"><Layers2 size={36} /></span>
            <h2>{t("Yaddaşını sına!")}</h2>
            <p>
              {t("{0} cüt, {1} kart. Hamısını ən az cəhdlə tap.", [
                pairs,
                columns * rows,
              ])}
            </p>
            <button className="button button-primary" onClick={start}>
              <Play size={18} />
              {t("Oyuna başla")}
            </button>
          </div>
        ) : (
          <>
            <GameStatus className="m3-memory-status">
              <h2>
                {done
                  ? mode === "solo"
                    ? t("Bütün cütləri tapdın!")
                    : winner === null
                      ? t("Heç-heçə!")
                      : t("{0} qalib gəldi!", [name(winner)])
                  : thinking
                    ? t("Bot düşünür…")
                    : mode === "solo"
                      ? t("İki kart seç.")
                      : t("{0}, növbə səndədir", [name(state.turn)])}
              </h2>
            </GameStatus>
            {mode !== "solo" && (
              <div className="m3-pair-scores">
                {[0, 1].map((side) => (
                  <div
                    key={side}
                    className={state.turn === side && !done ? "active" : ""}
                  >
                    <span>{name(side)}</span>
                    <strong>{state.scores[side]}</strong>
                  </div>
                ))}
              </div>
            )}
            <div
              className="solo-board pair-board"
              style={
                {
                  "--memory-columns": columns,
                  "--memory-mobile-columns": columns === 16 ? rows : columns,
                } as CSSProperties
              }
              role="group"
              aria-label={t("Yaddaş kartları")}
            >
              {state.deck.map((value, i) => {
                const face =
                  state.open.includes(i) || state.matched.includes(i);
                return (
                  <button
                    key={i}
                    className={`pair-card ${face ? "revealed" : ""} ${state.matched.includes(i) ? "matched" : ""}`}
                    disabled={
                      face ||
                      state.open.length === 2 ||
                      thinking ||
                      done ||
                      confirm
                    }
                    aria-label={t("Kart {0}: {1}", [
                      i + 1,
                      face ? t(cardNames[value]) : t("bağlı"),
                    ])}
                    onClick={() =>
                      dispatch({ type: "flip", index: i, actor: state.turn })
                    }
                  >
                    <span className="pair-inner" aria-hidden="true">
                      <span className="pair-back"><Layers2 aria-hidden="true" /></span>
                      <span className="pair-front">
                        <img
                          src={`./images/memory-objects/${value}.webp`}
                          alt=""
                          loading="lazy"
                          draggable={false}
                        />
                        {state.matched.includes(i) && (
                          <span className="memory-mark"><Check /></span>
                        )}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="m3-caption">
              {t(
                mode === "solo"
                  ? "Kartların yerini yadda saxla və bütün cütləri ən az cəhdlə tap."
                  : "Cütü tapan yenidən oynayır. Fərqli kartlarda növbə dəyişir.",
              )}
            </p>
            {done && (
              <button
                className="button button-primary full-width"
                onClick={start}
              >
                {t("Yenidən oyna")}
              </button>
            )}
          </>
        )}
      </div>
      <p className="m3-caption">
        {t("Nəticə yalnız bu səhifədə saxlanır. Hədiyyə verilmir.")}
      </p>
      <Dialog
        open={confirm}
        onClose={closeConfirmation}
        title={t("Yeni oyun başlansın?")}
      >
        <p>{t("Cari oyunun nəticəsi sıfırlanacaq.")}</p>
        <div className="solo-dialog-actions">
          <button className="button button-light" onClick={closeConfirmation}>
            {t("Davam et")}
          </button>
          <button className="button button-primary" onClick={start}>
            {t("Yeni oyun")}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
