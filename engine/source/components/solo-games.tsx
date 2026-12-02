"use client";
import { GameVictory } from "./game-victory";
import { gameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import { GameStatus } from "./game-status";
import { usePreferences } from "./preferences";

import { PlayLink as Link } from "./play-link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  ArrowRight,
  RotateCcw,
} from "lucide-react";
import {
  canMove,
  memoryDeck,
  slide,
  spawnTile,
  type Direction,
} from "@/lib/games/tiles";
import { Dialog } from "./dialog";
import { SessionBar } from "./session-bar";
import { useBoardSwipe } from "./use-board-swipe";

const symbols = ["☕", "🍋", "🍓", "🌿", "🍩", "🍒", "🥝", "🌻"];
const symbolNames = [
  "Kofe",
  "Limon",
  "Çiyələk",
  "Yarpaq",
  "Ponçik",
  "Gilas",
  "Kivi",
  "Günəbaxan",
];

export function SoloGame({ kind }: { kind: "2048" | "memory" }) {
  const { t, reduceMotion, preferences } = usePreferences();

  const memory = kind === "memory";
  const [board, setBoard] = useState<number[] | null>(null);
  const [score, setScore] = useState(0);
  const [opened, setOpened] = useState<number[]>([]);
  const [matched, setMatched] = useState<number[]>([]);
  const [turns, setTurns] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [continued, setContinued] = useState(false);
  const [motion, setMotion] = useState<ReturnType<typeof slide> | null>(null);
  const [appear, setAppear] = useState<number[]>([]);
  const busy = useRef(false);
  const moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (moveTimer.current) clearTimeout(moveTimer.current);
    },
    [],
  );
  const swipe = useBoardSwipe(move, !memory);
  function start() {
    if (moveTimer.current) clearTimeout(moveTimer.current);
    busy.current = false;
    setMotion(null);
    setAppear([]);
    setBoard(memory ? memoryDeck() : spawnTile(spawnTile(Array(16).fill(0))));
    setScore(0);
    setOpened([]);
    setMatched([]);
    setTurns(0);
    setContinued(false);
  }
  const won =
    !!board && (memory ? matched.length === 16 : board.some((v) => v >= 2048));
  const lost = !!board && !memory && !canMove(board);
  const blocked = lost || (won && !continued);
  function move(direction: Direction) {
    if (!board || memory || blocked || confirm || busy.current) return;
    const result = slide(board, direction);
    if (result.changed) {
      gameSound("2048", "move", preferences.volume);
      vibrateGame(preferences.vibration, result.gained > 0 ? "piece" : "tap");
      busy.current = true;
      setAppear([]);
      setMotion(result);
      const duration = reduceMotion ? 0 : 340;
      moveTimer.current = setTimeout(() => {
        const next = spawnTile(result.board);
        setAppear([
          ...result.merges,
          ...next.flatMap((v, i) => (v !== result.board[i] ? [i] : [])),
        ]);
        setBoard(next);
        setScore((previous) => previous + result.gained);
        setMotion(null);
        busy.current = false;
      }, duration);
    }
  }
  useEffect(() => {
    if (memory || !board) return;
    const handler = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLElement &&
        event.target.closest("input, textarea, select, a, [role=dialog]")
      )
        return;
      if (event.repeat) return;
      const direction = (
        {
          ArrowUp: "up",
          ArrowDown: "down",
          ArrowLeft: "left",
          ArrowRight: "right",
        } as const
      )[event.key as "ArrowUp"];
      if (direction) {
        event.preventDefault();
        move(direction);
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  });
  useEffect(() => {
    if (opened.length !== 2 || !board) return;
    const pair = board[opened[0]] === board[opened[1]];
    const duration = reduceMotion ? 0 : pair ? 500 : 1100;
    const timer = setTimeout(() => {
      if (pair) setMatched((previous) => [...previous, ...opened]);
      setOpened([]);
    }, duration);
    return () => clearTimeout(timer);
  }, [opened, board, reduceMotion]);
  function reveal(index: number) {
    if (
      !board ||
      opened.length === 2 ||
      opened.includes(index) ||
      matched.includes(index)
    )
      return;
    const selection = [...opened, index];
    if (selection.length === 2) {
      setTurns(turns + 1);
    }
    setOpened(selection);
  }
  return (
    <section className="solo-page m3-game m3-solo">
      <GameVictory message={won && t("Qalib gəldin!")} />

      <SessionBar
        id={memory ? "memory" : "2048"}
        mode="solo"
        difficulty="easy"
      />
      <Link className="back-link" href="/oyna">
        <ArrowLeft size={17} /> {t("Bütün oyunlar")}{" "}
      </Link>
      <div className="solo-heading">
        <div>
          <span className="eyebrow">{t("BİR AZ ÖZÜNƏ VAXT AYIR")}</span>
          <h1>{memory ? t("Yaddaş kartları") : "2048"}</h1>
          <p>
            {memory
              ? t("Kartları aç, eyni şəkilli cütləri tap.")
              : t("Eyni rəqəmləri birləşdir. 2048-ə çata bilərsən?")}
          </p>
        </div>
        <span className="solo-mode">{t("1 oyunçu")}</span>
      </div>
      <div className="solo-layout">
        <div className="solo-surface">
          <div className="solo-stats">
            <span>
              {memory ? t("Cəhd") : t("Hesab")}
              <strong>{memory ? turns : score}</strong>
            </span>
            <span>
              {memory ? t("Tapılan cüt") : t("Hədəf")}
              <strong>{memory ? `${matched.length / 2} / 8` : "2048"}</strong>
            </span>
            <button
              className="button button-light"
              onClick={() => (board ? setConfirm(true) : start())}
            >
              <RotateCcw size={17} />
              {board ? t("Yenidən") : t("Başla")}
            </button>
          </div>
          {!board ? (
            <div className="solo-welcome">
              <span aria-hidden="true">{memory ? "✿" : "2048"}</span>
              <h2>
                {memory ? t("Yaddaşını sına!") : t("Hər gediş yeni fürsətdir.")}
              </h2>
              <p>
                {memory
                  ? t("8 cüt, 16 kart. Hamısını ən az cəhdlə tap.")
                  : t("Ox düymələri və ya barmağınla sürüşdürərək oyna.")}
              </p>
              <button className="button button-primary" onClick={start}>
                {t("Oyuna başla")} <ArrowRight size={18} />
              </button>
            </div>
          ) : (
            <>
              <div
                className={`solo-board ${memory ? "pair-board" : "tile-board"}`}
                role="group"
                aria-label={memory ? t("Yaddaş kartları") : t("2048 taxtası")}
                tabIndex={memory ? undefined : 0}
                {...swipe}
              >
                {board.map((value, i) =>
                  memory ? (
                    <button
                      key={i}
                      className={`pair-card ${opened.includes(i) || matched.includes(i) ? "revealed" : ""} ${matched.includes(i) ? "matched" : ""}`}
                      disabled={
                        matched.includes(i) ||
                        opened.includes(i) ||
                        opened.length === 2
                      }
                      aria-label={t("Kart {0}: {1}", [
                        i + 1,
                        opened.includes(i) || matched.includes(i)
                          ? t(symbolNames[value])
                          : t("bağlı"),
                      ])}
                      onClick={() => reveal(i)}
                    >
                      <span className="pair-inner" aria-hidden="true">
                        <span className="pair-back">✦</span>
                        <span className="pair-front">{symbols[value]}</span>
                      </span>
                    </button>
                  ) : (
                    <div
                      key={i}
                      className={`number-tile tile-${Math.min(motion ? 0 : value, 2048)} ${!motion && appear.includes(i) ? "tile-appear" : ""}`}
                      aria-label={t("Xana {0}: {1}", [
                        i + 1,
                        value || t("boş"),
                      ])}
                    >
                      {motion ? "" : value || ""}
                    </div>
                  ),
                )}
                {!memory && motion && (
                  <div className="tile-motion-layer" aria-hidden="true">
                    {motion.motions.map((tile) => (
                      <div
                        key={tile.from}
                        className={`number-tile tile-${Math.min(tile.value, 2048)} tile-travelling`}
                        style={
                          {
                            gridColumn: (tile.to % 4) + 1,
                            gridRow: Math.floor(tile.to / 4) + 1,
                            "--travel-x": (tile.from % 4) - (tile.to % 4),
                            "--travel-y":
                              Math.floor(tile.from / 4) -
                              Math.floor(tile.to / 4),
                          } as CSSProperties
                        }
                      >
                        {tile.value}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {!memory && (
                <div
                  className="direction-controls"
                  aria-label={t("Hərəkət düymələri")}
                >
                  {(
                    [
                      ["left", ArrowLeft, t("Sola")],
                      ["up", ArrowUp, t("Yuxarı")],
                      ["down", ArrowDown, t("Aşağı")],
                      ["right", ArrowRight, t("Sağa")],
                    ] as const
                  ).map(([d, Icon, label]) => (
                    <button
                      key={d}
                      aria-label={label}
                      disabled={blocked || !!motion}
                      onClick={() => move(d)}
                    >
                      <Icon size={22} />
                    </button>
                  ))}
                </div>
              )}
              <GameStatus className="solo-result">
                {won ? (
                  <>
                    <h2>
                      {memory
                        ? t("Bütün cütləri tapdın!")
                        : t("2048! Təbriklər!")}
                    </h2>
                    <p>
                      {memory
                        ? t("{0} cəhdlə oyunu tamamladın.", [turns])
                        : t("Hesabın: {0}", [score])}
                    </p>
                    {!memory && !continued && (
                      <button
                        className="button button-primary"
                        onClick={() => setContinued(true)}
                      >
                        {t("Davam et")}{" "}
                      </button>
                    )}
                  </>
                ) : lost ? (
                  <>
                    <h2>{t("Gediş qalmadı")}</h2>
                    <p>
                      {t("Hesabın:")} {score}
                      {t(". Yeni oyunla yenidən sına.")}
                    </p>
                  </>
                ) : (
                  <p>
                    {memory
                      ? t("{0} cüt tapılıb. İki kart seç.", [
                          matched.length / 2,
                        ])
                      : t("Eyni rəqəmlər bir gedişdə bir dəfə birləşir.")}
                  </p>
                )}
              </GameStatus>
            </>
          )}
        </div>
        <aside className="solo-guide">
          <span className="eyebrow">{t("NECƏ OYNANIR?")}</span>
          <h2>
            {memory
              ? t("Diqqətlə bax. Yadında saxla.")
              : t("Kiçik rəqəmlər, böyük hədəf.")}
          </h2>
          {memory ? (
            <ol>
              <li>{t("İstənilən iki bağlı kartı aç.")}</li>
              <li>{t("Şəkillər eynidirsə, cüt açıq qalır.")}</li>
              <li>
                {t("Fərqlidirsə, yenidən bağlanır. Yerlərini yadda saxla!")}
              </li>
              <li>{t("8 cütü taparaq oyunu tamamla.")}</li>
            </ol>
          ) : (
            <ol>
              <li>
                {t(
                  "Oxlarla və ya taxtanı sürüşdürərək bütün xanaları hərəkət etdir.",
                )}{" "}
              </li>
              <li>{t("Eyni rəqəmlər toxunanda toplanır: 2 + 2 = 4.")}</li>
              <li>{t("Hər uğurlu gedişdən sonra yeni 2 və ya 4 yaranır.")}</li>
              <li>
                {t(
                  "2048-ə çat. Boş yer və mümkün birləşmə qalmadıqda oyun bitir.",
                )}{" "}
              </li>
            </ol>
          )}
          <p className="muted">
            {t(
              "Bu oyun tək oyunçu üçündür. Nəticə bu səhifədə saxlanır; səhifəni yeniləyəndə sıfırlanır.",
            )}{" "}
          </p>
        </aside>
      </div>
      <Dialog
        open={confirm}
        onClose={() => setConfirm(false)}
        title={t("Yeni oyun başlansın?")}
      >
        <p>{t("Cari oyunun nəticəsi sıfırlanacaq.")}</p>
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
              start();
              setConfirm(false);
            }}
          >
            {t("Yeni oyun")}{" "}
          </button>
        </div>
      </Dialog>
    </section>
  );
}
