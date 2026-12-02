"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { PlayLink as Link } from "./play-link";
import { ArrowLeft, Dices, RotateCcw, Star } from "lucide-react";
import {
  ludoBot,
  ludoChoices,
  ludoColors,
  ludoHome,
  ludoParked,
  ludoPoint,
  ludoRotate,
  ludoSafe,
  ludoSeats,
  ludoStars,
  ludoTarget,
  ludoTrack,
  moveLudo,
  newLudo,
  type LudoDifficulty,
  type LudoSeat,
  type LudoState,
} from "@/lib/games/ludo";
import { gameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import { GameVictory } from "./game-victory";
import { usePreferences } from "./preferences";
import { usePieceDrag } from "./use-piece-drag";
import "./ludo.css";

const rollDuration = 430;
const dicePips = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];
const corners = ["top-left", "top-right", "bottom-right", "bottom-left"];
const lanes = ludoSeats.flatMap((seat) =>
  Array.from({ length: 5 }, (_, step) => ({
    seat,
    point: ludoRotate([7, step + 1], seat),
  })),
);

type Remote = {
  state: LudoState;
  player: 0 | 1;
  names: string[];
  locked: boolean;
  status: string;
  move: (input: Record<string, unknown>) => void;
};
type Props = {
  count?: 2 | 3 | 4;
  bot?: boolean;
  difficulty?: LudoDifficulty;
  remote?: Remote;
};

export function Ludo({
  count = 2,
  bot = false,
  difficulty = "easy",
  remote,
}: Props) {
  const { t, preferences, reduceMotion } = usePreferences();
  const [local, setLocal] = useState(() => newLudo(count));
  const [animating, setAnimating] = useState(false);
  const s = remote?.state ?? local;
  const [face, setFace] = useState(s.die ?? 1);
  const seen = useRef(s.revision);
  const board = useRef<HTMLDivElement>(null);
  const isBot = bot && s.turn !== 0;
  const choices = ludoChoices(s);
  const enabled =
    !animating &&
    !isBot &&
    s.winner === null &&
    (!remote || (!remote.locked && s.seats[remote.player] === s.turn));

  function playerName(seat: LudoSeat) {
    const index = s.seats.indexOf(seat);
    if (remote) return remote.names[index] ?? t(ludoColors[seat]);
    if (!bot) return "Player " + (index + 1);
    return seat === 0 ? "Player 1" : `${t("Bot")} ${index}`;
  }
  function submit(input: Record<string, unknown>) {
    if (!enabled) return;
    if (remote) remote.move(input);
    else setLocal((state) => moveLudo(state, input) ?? state);
  }
  function targetFor(piece: number) {
    if (!enabled || !choices.includes(piece) || s.die === null) return null;
    const next = ludoTarget(s.pawns[s.turn][piece], s.die);
    return next === null ? null : ludoPoint(s.turn, next, piece);
  }
  const { drag, handlers } = usePieceDrag<number, string>(
    (x, y) => {
      const box = board.current?.getBoundingClientRect();
      if (!box) return { x, y, target: null };
      const left = x - box.left,
        top = y - box.top;
      const r = Math.floor((top / box.height) * 15),
        c = Math.floor((left / box.width) * 15);
      return {
        x: left,
        y: top,
        target: r >= 0 && r < 15 && c >= 0 && c < 15 ? `${r}-${c}` : null,
      };
    },
    (piece, cell) => {
      if (targetFor(piece)?.join("-") === cell) submit({ kind: "move", piece });
    },
  );
  const drop = drag ? targetFor(drag.piece) : null;

  useLayoutEffect(() => {
    if (seen.current === s.revision || !s.event) return;
    seen.current = s.revision;
    const event = s.event;
    if (event.kind === "roll") {
      setFace(event.die);
      gameSound("ludo", "move", preferences.volume);
      vibrateGame(preferences.vibration, "dice");
    }
    const steps =
      event.kind === "move" && event.from >= 0 ? event.to - event.from : 1;
    const duration = reduceMotion
      ? 0
      : event.kind === "roll"
        ? rollDuration
        : 145 + steps * 38;
    let flight: Animation | undefined;
    if (duration && event.kind === "move") {
      const host = board.current;
      const pawn = host?.querySelector<HTMLButtonElement>(
        `[data-ludo-pawn="${event.seat}-${event.piece}"]`,
      );
      if (host && pawn) {
        const [row, column] = ludoPoint(event.seat, event.to, event.piece);
        const unit = host.clientWidth / 15;
        const keyframes = Array.from({ length: steps + 1 }, (_, step) => {
          const [r, c] = ludoPoint(event.seat, event.from + step, event.piece);
          return {
            transform: `translate(-50%,-50%) translate(${(c - column) * unit}px,${(r - row) * unit}px)`,
          };
        });
        flight = pawn.animate(keyframes, { duration, easing: "linear" });
      }
    }
    setAnimating(duration > 0);
    const timer = setTimeout(() => {
      setAnimating(false);
      if (event.kind === "move") {
        gameSound("ludo", "move", preferences.volume);
        if (s.winner === null)
          vibrateGame(
            preferences.vibration,
            event.captured ? "capture" : "piece",
          );
      }
    }, duration);
    return () => {
      clearTimeout(timer);
      flight?.cancel();
      setAnimating(false);
    };
  }, [s.revision, reduceMotion]);

  useEffect(() => {
    if (!isBot || animating || s.winner !== null) return;
    const timer = setTimeout(
      () => {
        const piece = ludoBot(s, difficulty);
        const input =
          s.die === null ? { kind: "roll" } : { kind: "move", piece };
        setLocal((state) =>
          state === s ? (moveLudo(state, input) ?? state) : state,
        );
      },
      reduceMotion ? 230 : 400,
    );
    return () => clearTimeout(timer);
  }, [s, isBot, animating, difficulty, reduceMotion]);

  function reset() {
    seen.current = 0;
    setFace(1);
    setLocal(newLudo(count));
  }

  const groups = new Map<
    string,
    { seat: LudoSeat; piece: number; progress: number }[]
  >();
  for (const seat of s.seats) {
    s.pawns[seat].forEach((progress, piece) => {
      const point = ludoPoint(seat, progress, piece).join("-");
      groups.set(point, [
        ...(groups.get(point) ?? []),
        { seat, piece, progress },
      ]);
    });
  }
  const winner = s.winner;
  const won =
    winner !== null &&
    !animating &&
    (remote ? s.seats[remote.player] === winner : !bot || winner === 0);
  const lockedStatus = remote?.status;
  const turnLabel =
    animating && s.event?.kind === "roll"
      ? t("{0} zər atır…", [playerName(s.event.seat)])
      : winner !== null
        ? t("{0} qalib gəldi!", [playerName(winner)])
        : t(s.die === null ? "{0}, zəri at" : "{0}, daşı xanaya sürüşdür", [
            playerName(s.turn),
          ]);

  return (
    <section className="ludo-page" aria-label="Ludo">
      <GameVictory
        message={won && t("{0} qalib gəldi!", [playerName(winner)])}
      />
      <header className="ludo-heading">
        <Link
          href="/oyna/ludo/secim"
          className="m-icon"
          aria-label={t("Rejim seçimi")}
        >
          <ArrowLeft size={19} />
        </Link>
        <h1>Ludo</h1>
        {!remote && (
          <button
            type="button"
            className="m-icon"
            onClick={reset}
            aria-label={t("Yenidən")}
          >
            <RotateCcw size={19} />
          </button>
        )}
      </header>
      <div className="ludo-layout">
        <div className="ludo-frame">
          <div
            className="ludo-board"
            ref={board}
            aria-label={t("Ludo taxtası")}
            role="group"
          >
            {ludoTrack.map(([row, column], i) => (
              <span
                key={i}
                className={`ludo-square ${i % 13 === 0 ? "ludo-start" : ""}`}
                data-color={Math.floor(i / 13)}
                style={{ gridArea: `${row + 1}/${column + 1}` }}
                aria-hidden="true"
              >
                {ludoStars.includes(i) && (
                  <Star size="57%" fill="currentColor" />
                )}
              </span>
            ))}
            {lanes.map(({ seat, point: [row, column] }) => (
              <span
                key={row * 15 + column}
                className="ludo-square ludo-lane"
                data-color={seat}
                style={{ gridArea: `${row + 1}/${column + 1}` }}
                aria-hidden="true"
              />
            ))}
            {ludoSeats.map((seat) => (
              <div
                className={`ludo-yard ${corners[seat]}${s.seats.includes(seat) ? "" : " ludo-idle-yard"}`}
                data-color={seat}
                key={seat}
                aria-hidden="true"
              >
                <span />
                <span />
                <span />
                <span />
              </div>
            ))}
            <div className="ludo-home" aria-hidden="true">
              <Star size="24%" fill="currentColor" />
            </div>
            {drop && (
              <span
                className="ludo-drop-target"
                data-color={s.turn}
                aria-hidden="true"
                style={{ gridArea: `${drop[0] + 1}/${drop[1] + 1}` }}
              />
            )}
            {[...groups.values()].flatMap((stack) =>
              stack.map(({ seat, piece, progress }, index) => {
                const [row, column] = ludoPoint(seat, progress, piece);
                const active =
                  enabled && seat === s.turn && choices.includes(piece);
                const offset =
                  stack.length > 1
                    ? (index / (stack.length - 1) - 0.5) * 1.65
                    : 0;
                return (
                  <button
                    type="button"
                    key={`${seat}-${piece}`}
                    data-ludo-pawn={`${seat}-${piece}`}
                    data-progress={progress}
                    data-color={seat}
                    className={`ludo-pawn ${active ? "ludo-pawn-ready" : ""}${progress === ludoHome ? " ludo-arrived" : ""}`}
                    aria-label={`${t(ludoColors[seat])} · ${t("Daş {0}", [piece + 1])}`}
                    disabled={!active}
                    style={{
                      left: `${((column + 0.5) / 15) * 100 + offset}%`,
                      top: `${((row + 0.5) / 15) * 100}%`,
                    }}
                    {...handlers(
                      piece,
                      () => submit({ kind: "move", piece }),
                      active,
                      false,
                    )}
                  >
                    <span className="ludo-pawn-shape" aria-hidden="true" />
                  </button>
                );
              }),
            )}
            {drag && drop && (
              <span
                className="ludo-pawn ludo-dragging"
                data-color={s.turn}
                aria-hidden="true"
                style={{ left: drag.x, top: drag.y }}
              >
                <span className="ludo-pawn-shape" />
              </span>
            )}
          </div>
        </div>
        <aside className="ludo-controls">
          <div className="ludo-scores">
            {s.seats.map((seat) => (
              <div
                className={`ludo-score ${seat === s.turn ? "ludo-current" : ""}`}
                key={seat}
                data-color={seat}
              >
                <span className="ludo-pawn-shape" aria-hidden="true" />
                <span>
                  <b>{playerName(seat)}</b>
                  <small>{t(ludoColors[seat])}</small>
                </span>
                <strong>
                  {s.pawns[seat].filter((p) => p === ludoHome).length}/4
                </strong>
              </div>
            ))}
          </div>
          <p className="ludo-turn" role="status" data-color={s.turn}>
            {lockedStatus ? t(lockedStatus) : turnLabel}
          </p>
          <div className="ludo-roll">
            <div
              className={`ludo-die ${animating && s.event?.kind === "roll" ? "ludo-die-rolling" : ""}`}
              role="img"
              aria-label={t("Zər {0}", [face])}
            >
              {Array.from({ length: 9 }, (_, i) => (
                <i
                  className={dicePips[face].includes(i) ? "ludo-pip" : ""}
                  key={i}
                />
              ))}
            </div>
            <button
              type="button"
              className="button button-primary ludo-roll-button"
              disabled={!enabled || s.die !== null}
              onClick={() => submit({ kind: "roll" })}
            >
              <Dices size={20} /> {t("Zər at")}
            </button>
          </div>
        </aside>
      </div>
    </section>
  );
}
