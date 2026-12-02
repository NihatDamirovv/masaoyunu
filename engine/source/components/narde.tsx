"use client";
import { currentPlayHref } from "@/lib/play-routing";
import { GameVictory } from "./game-victory";
import "./narde-motion.css";
import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import {
  newNarde,
  moveNarde,
  nardeLegal,
  nardePaths,
  nardeResult,
  type NardeState,
} from "@/lib/games/narde";
import { usePreferences } from "./preferences";
import {
  useTableSession,
  tableLevels,
  type TableLevel,
} from "./use-table-session";
import { Menu, LogOut, Undo2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Dialog } from "./dialog";
import { NardeDie, nardeRollFinish, nardeRollTime } from "./narde-die";
import { createPortal } from "react-dom";
import { nardeSound, unlockNardeAudio } from "@/lib/narde-audio";
import { vibrateGame } from "@/lib/game-vibration";
import { DismissibleNotice } from "./dismissible-notice";
import { RewardWallet } from "./reward-wallet";
const create = (l: TableLevel, friend: boolean) =>
  newNarde(l, Math.random, !friend);
const play = (s: NardeState, input: Record<string, unknown>, friend: boolean) =>
  moveNarde(s, input, Math.random, !friend);
const project = (s: NardeState) => s;
const checkerFlight = 385;
export function Narde({
  reward = false,
  remote,
}: {
  reward?: boolean;
  remote?: {
    state: NardeState;
    me: 0 | 1;
    locked: boolean;
    error: string;
    move: (input: Record<string, unknown>) => void;
    leave: () => void;
  };
}) {
  const { t, reduceMotion, preferences } = usePreferences();
  const session = useTableSession({
    game: "narde",
    field: "narde",
    reward,
    create,
    play,
    project,
  });
  const a = remote
    ? {
        ...session,
        state: remote.state,
        friend: true,
        busy: remote.locked,
        error: remote.error,
        move: async (input: Record<string, unknown>) => {
          remote.move(input);
          return true;
        },
      }
    : session;
  const s = a.state;
  const router = useRouter();
  const [selected, setSelected] = useState<number | null>(null),
    [menu, setMenu] = useState(false),
    [intro, setIntro] = useState(true),
    [introStep, setIntroStep] = useState(0),
    [introVersion, setIntroVersion] = useState(0),
    [diceAnimating, setDiceAnimating] = useState(false),
    [botAnimating, setBotAnimating] = useState(false),
    [movingBoard, setMovingBoard] = useState<{
      player: 0 | 1;
      men: number[];
      off: number;
    } | null>(null);
  const seenRemoteMoves = useRef(remote?.state.moves);
  const [ghost, setGhost] = useState<{
    x: number;
    y: number;
    size: number;
    player: number;
    flight?: { dx: number; dy: number };
  } | null>(null);
  const dragging = useRef<{
      from: number;
      x: number;
      y: number;
      size: number;
      active: boolean;
      player: number;
    } | null>(null),
    suppressClick = useRef(false),
    moving = useRef(false),
    ghostNode = useRef<HTMLSpanElement | null>(null),
    dragFrame = useRef<number | null>(null),
    dragPosition = useRef({ x: 0, y: 0 });
  useEffect(
    () => () => {
      if (dragFrame.current !== null) cancelAnimationFrame(dragFrame.current);
    },
    [],
  );
  useEffect(() => {
    const unlock = () => unlockNardeAudio();
    document.addEventListener("pointerdown", unlock, { once: true });
    return () => document.removeEventListener("pointerdown", unlock);
  }, []);
  const lastRoll = useRef("");
  const rollKey = s?.roll.length
    ? `${introVersion}:${s.rollId ?? s.roll.join(":")}`
    : "";
  useLayoutEffect(() => {
    if (!s || intro || !s.roll.length || lastRoll.current === rollKey) return;
    lastRoll.current = rollKey;
    setDiceAnimating(!reduceMotion);
    nardeSound("dice", preferences.volume);
    vibrateGame(preferences.vibration, "dice");
    const timer = setTimeout(
      () => setDiceAnimating(false),
      reduceMotion ? 0 : nardeRollFinish,
    );
    return () => {
      clearTimeout(timer);
      setDiceAnimating(false);
    };
  }, [rollKey, intro, reduceMotion]);
  useEffect(() => {
    if (!s) return;
    setIntro(true);
    setIntroStep(0);
    const step = reduceMotion ? 180 : nardeRollTime + 85;
    const first = setTimeout(() => setIntroStep(1), step),
      second = setTimeout(() => setIntroStep(2), step * 2),
      done = setTimeout(() => setIntro(false), step * 2 + 500);
    return () => {
      clearTimeout(first);
      clearTimeout(second);
      clearTimeout(done);
    };
  }, [a.view?.id, a.ready, introVersion, reduceMotion]);
  useEffect(() => {
    if (
      !s ||
      !s.awaitingEnd ||
      (remote && s.turn !== remote.me) ||
      intro ||
      menu ||
      diceAnimating ||
      botAnimating ||
      a.busy ||
      a.uncertain ||
      s.outcome !== "playing" ||
      (s.dice.length && !s.awaitingEnd)
    )
      return;
    const timer = setTimeout(() => {
      setSelected(null);
      void a.move({ kind: "end" });
    }, 1000);
    return () => clearTimeout(timer);
  }, [s, a.busy, a.uncertain, intro, menu, diceAnimating, botAnimating]);
  useLayoutEffect(() => {
    if (!s) return;
    const previous = seenRemoteMoves.current;
    if (remote) seenRemoteMoves.current = s.moves;
    if (intro || reduceMotion) return;
    const rivalMove =
      remote &&
      previous !== undefined &&
      s.moves > previous &&
      s.lastMove &&
      s.lastMove.player !== remote.me
        ? s.lastMove
        : null;
    const player = rivalMove?.player ?? 1;
    const path = rivalMove
      ? [{ from: rivalMove.from, to: rivalMove.to }]
      : !a.friend && !s.dice.length
        ? s.lastBot.map((move) => ({
            from: move.from,
            to: Math.min(24, move.from + move.die),
          }))
        : [];
    if (!path.length) return;
    const men = [...s.men[player]];
    let off = s.off[player];
    for (const { from, to } of [...path].reverse()) {
      men[from]++;
      if (to === 24) off--;
      else men[to]--;
    }
    const show = () => setMovingBoard({ player, men: [...men], off });
    const timers: ReturnType<typeof setTimeout>[] = [];
    const later = (action: () => void, ms: number) =>
      timers.push(setTimeout(action, ms));
    show();
    setBotAnimating(true);
    const initialDelay = rivalMove ? 0 : nardeRollFinish + 80;
    path.forEach(({ from, to }, index) => {
      later(
        () => {
          const origin = document.querySelector(
            `[data-nd-point="${(from + player * 12) % 24}"] .nd-stack i:last-of-type`,
          );
          const destination = document.querySelector(
            to === 24
              ? `[data-nd-off="${player}"]`
              : `[data-nd-point="${(to + player * 12) % 24}"]`,
          );
          const target = destination?.querySelector(".nd-next-spot");
          const a = origin?.getBoundingClientRect();
          const b = target?.getBoundingClientRect();
          if (a && b) {
            const x = a.x + a.width / 2,
              y = a.y + a.height / 2;
            const dx = b.x + b.width / 2 - x,
              dy = b.y + b.height / 2 - y;
            setGhost({
              x,
              y,
              size: Math.min(a.width, a.height),
              player,
              flight: { dx, dy },
            });
          }
          men[from]--;
          show();
          later(() => {
            if (to === 24) off++;
            else men[to]++;
            show();
            setGhost(null);
            nardeSound("stone", preferences.volume);
            vibrateGame(preferences.vibration, "piece");
          }, checkerFlight + 5);
        },
        initialDelay + index * (checkerFlight + 55),
      );
    });
    later(
      () => {
        setMovingBoard(null);
        setBotAnimating(false);
      },
      initialDelay + path.length * (checkerFlight + 55),
    );
    return () => {
      timers.forEach(clearTimeout);
      setMovingBoard(null);
      setBotAnimating(false);
      setGhost(null);
    };
  }, [rollKey, s?.moves, intro, reduceMotion]);
  const legal = useMemo(
      () => (s && s.outcome === "playing" ? nardeLegal(s) : []),
      [s],
    ),
    enabled =
      !intro &&
      !menu &&
      !diceAnimating &&
      !botAnimating &&
      !a.busy &&
      !a.uncertain &&
      (!remote || s?.turn === remote.me);
  const options = useMemo(
    () =>
      s && selected !== null
        ? [
            ...new Map(
              nardePaths(s, selected).map((path) => {
                const last = path.at(-1)!,
                  to = Math.min(24, last.from + last.die);
                return [
                  to,
                  {
                    from: selected,
                    to,
                    die: path.reduce((n, m) => n + m.die, 0),
                  },
                ];
              }),
            ).values(),
          ]
        : [],
    [s, selected],
  );
  const thrower =
    s?.rolledBy ?? (s ? (s.dice.length ? s.turn : 1 - s.turn) : 0);
  const showDice =
    s &&
    !intro &&
    !!s.roll.length &&
    (diceAnimating || botAnimating || s.dice.length > 0 || s.awaitingEnd);
  async function slide(from: number, to: number, animated = false) {
    if (!s || !enabled || moving.current) return;
    if (
      !nardePaths(s, from).some((path) => {
        const last = path.at(-1)!;
        return Math.min(24, last.from + last.die) === to;
      })
    )
      return;
    moving.current = true;
    if (animated && !reduceMotion) {
      const start = document.querySelector<HTMLElement>(
          `[data-nd-point="${(from + s.turn * 12) % 24}"] .nd-stack i:last-child`,
        ),
        end = document.querySelector<HTMLElement>(
          to === 24
            ? `[data-nd-off="${s.turn}"]`
            : `[data-nd-point="${(to + s.turn * 12) % 24}"] .nd-cap-hit`,
        );
      if (start && end) {
        const a = start.getBoundingClientRect(),
          b = end.getBoundingClientRect();
        setGhost({
          x: a.x + a.width / 2,
          y: a.y + a.height / 2,
          size: a.width,
          player: s.turn,
        });
        await new Promise((r) => setTimeout(r, 20));
        setGhost({
          x: b.x + b.width / 2,
          y: b.y + b.height / 2,
          size: a.width,
          player: s.turn,
        });
        await new Promise((r) => setTimeout(r, 330));
      }
    }
    // Contact feedback follows the visible landing, not network/bot completion.
    if (
      nardePaths(s, from).some((path) => {
        const last = path.at(-1)!;
        return Math.min(24, last.from + last.die) === to;
      })
    )
      nardeSound("stone", preferences.volume);
    const ok = await a.move({ kind: "slide", from, to });
    if (ok) {
      vibrateGame(preferences.vibration, "piece");
    }
    setGhost(null);
    setSelected(null);
    moving.current = false;
  }
  function dragStart(e: PointerEvent<HTMLButtonElement>, from: number) {
    if (!enabled || !legal.some((m) => m.from === from)) return;
    unlockNardeAudio();
    const disc = e.currentTarget.querySelector(".nd-stack i"),
      rect = disc?.getBoundingClientRect();
    dragging.current = {
      from,
      x: e.clientX,
      y: e.clientY,
      size: rect?.width || 40,
      active: false,
      player: s!.turn,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function dragMove(e: PointerEvent<HTMLButtonElement>) {
    const d = dragging.current;
    if (!d) return;
    if (!d.active && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) {
      d.active = true;
      setSelected(d.from);
    }
    if (d.active) {
      dragPosition.current = { x: e.clientX, y: e.clientY };
      if (!ghostNode.current) {
        setGhost({
          x: e.clientX,
          y: e.clientY,
          size: d.size,
          player: d.player,
        });
      } else if (dragFrame.current === null) {
        dragFrame.current = requestAnimationFrame(() => {
          dragFrame.current = null;
          const el = ghostNode.current;
          if (el) {
            el.style.left = dragPosition.current.x + "px";
            el.style.top = dragPosition.current.y + "px";
          }
        });
      }
    }
  }
  function dragEnd(e: PointerEvent<HTMLButtonElement>) {
    const d = dragging.current;
    dragging.current = null;
    if (dragFrame.current !== null) {
      cancelAnimationFrame(dragFrame.current);
      dragFrame.current = null;
    }
    if (!d?.active) return;
    suppressClick.current = true;
    setTimeout(() => {
      suppressClick.current = false;
    }, 0);
    const tray = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("[data-nd-off]");
    if (tray) {
      setGhost(null);
      if (Number(tray.dataset.ndOff) === d.player) void slide(d.from, 24);
      return;
    }
    const point = document
      .elementFromPoint(e.clientX, e.clientY)
      ?.closest<HTMLElement>("[data-nd-point]");
    setGhost(null);
    if (point) {
      const to = (Number(point.dataset.ndPoint) - d.player * 12 + 24) % 24;
      void slide(d.from, to);
    }
  }

  const color = (p: number) => p === 0 ? "Player 1" : a.friend ? "Player 2" : "Bot";
  function point(physical: number) {
    if (!s) return null;
    const men = s.men.map((points, player) =>
      movingBoard?.player === player ? movingBoard.men : points,
    );
    const ownPos = (physical - s.turn * 12 + 24) % 24,
      enemyPos = (physical - (1 - s.turn) * 12 + 24) % 24;
    const player = men[s.turn][ownPos]
      ? s.turn
      : men[1 - s.turn][enemyPos]
        ? 1 - s.turn
        : -1;
    const count =
      player < 0 ? 0 : men[player][(physical - player * 12 + 24) % 24];
    const selectable = legal.some((m) => m.from === ownPos),
      destinations = options.filter(
        (m) => m.to < 24 && (m.to + s.turn * 12) % 24 === physical,
      );
    const target = destinations[0];
    return (
      <button
        key={physical}
        data-nd-point={physical}
        onPointerDown={(e) => dragStart(e, ownPos)}
        onPointerMove={dragMove}
        onPointerUp={dragEnd}
        onPointerCancel={() => {
          dragging.current = null;
          setGhost(null);
        }}
        className={`nd-point ${physical % 2 ? "nd-dark" : "nd-light"} ${selected === ownPos && selectable ? "nd-selected" : ""} ${target ? "nd-target" : ""}`}
        disabled={!enabled || (!selectable && !target)}
        aria-label={`${t("Xana")} ${physical + 1}: ${count} ${player < 0 ? "" : color(player)}`}
        onClick={() => {
          if (suppressClick.current) {
            suppressClick.current = false;
            return;
          }
          if (target) {
            void slide(target.from, target.to, true);
            setSelected(null);
          } else setSelected(ownPos);
        }}
      >
        <span className="nd-recess" aria-hidden="true">
          <span className="nd-cap-hit" />
        </span>
        <span className="nd-stack">
          {Array.from({ length: Math.min(count, 15) }, (_, i) => (
            <i
              key={i}
              className={player === 0 ? "nd-white" : "nd-black"}
              style={
                {
                  "--stack-index": i,
                  animationTimingFunction: `steps(${Math.round(preferences.fps * 0.3)})`,
                } as CSSProperties
              }
            >
              <span className="nd-checker-star" aria-hidden="true">
                ✷
              </span>
            </i>
          ))}
          <span
            className="nd-next-spot"
            aria-hidden="true"
            style={{ "--stack-index": count } as CSSProperties}
          />
        </span>
        {target && <b>●</b>}
      </button>
    );
  }
  const result = s ? nardeResult(s) : null;
  function tray(player: number) {
    const off =
      movingBoard?.player === player ? movingBoard.off : (s?.off[player] ?? 0);
    const can =
      enabled &&
      s?.turn === player &&
      selected !== null &&
      options.some((m) => m.to === 24);
    return (
      <button
        data-nd-off={player}
        className={`nd-off-tray nd-off-${player} ${can ? "nd-off-ready" : ""}`}
        aria-label={t(player === 0 ? "Ağ daşları yığ" : "Qara daşları yığ")}
        onClick={() => {
          if (can && selected !== null) void slide(selected, 24, true);
        }}
      >
        <span className="nd-tray-label">{off}/15</span>
        {Array.from({ length: off }, (_, i) => (
          <i
            key={i}
            className={player === 0 ? "nd-white" : "nd-black"}
            style={{ "--off-index": i } as CSSProperties}
          />
        ))}
        <span
          className="nd-next-spot"
          aria-hidden="true"
          style={{ "--off-index": off } as CSSProperties}
        />
      </button>
    );
  }
  return (
    <section className={`nd-immersive ${reduceMotion ? "table-still" : ""}`}>
      {ghost &&
        createPortal(
          <span
            ref={ghostNode}
            className={`nd-drag-ghost ${ghost.flight ? "nd-rival-flight" : ""} ${ghost.player === 0 ? "nd-white" : "nd-black"} ${dragging.current?.active ? "nd-free-drag" : ""}`}
            style={
              {
                left: ghost.x,
                top: ghost.y,
                width: ghost.size,
                height: ghost.size,
                fontSize: ghost.size * 0.45,
                "--nd-rival-x": `${ghost.flight?.dx ?? 0}px`,
                "--nd-rival-y": `${ghost.flight?.dy ?? 0}px`,
              } as CSSProperties
            }
            aria-hidden="true"
          >
            ✷
          </span>,
          document.body,
        )}
      <h1 className="nd-sr">{t("Uzun nərd")}</h1>
      <div className="nd-landscape">
        <div
          className="nd-wood-board"
          aria-label={t("Nərd taxtası")}
          aria-busy={a.busy}
        >
          <div className="nd-half nd-half-left">
            {tray(1)}
            <div className="nd-row nd-top">
              {Array.from({ length: 6 }, (_, i) => point(11 - i))}
            </div>
            <div className="nd-row nd-bottom">
              {Array.from({ length: 6 }, (_, i) => point(12 + i))}
            </div>
          </div>
          <aside className="nd-control-bar" aria-label={t("Oyun menyusu")}>
            <button
              onClick={() => setMenu(true)}
              aria-label={t("Oyun menyusu")}
            >
              <Menu size={22} />
            </button>
            <button
              aria-label={t("Geri al")}
              title={t("Rəqib başlamazdan əvvəl geri al")}
              disabled={
                !enabled || !s?.history?.length || s?.outcome !== "playing"
              }
              onClick={() => {
                setSelected(null);
                void a.move({ kind: "undo" });
              }}
            >
              <Undo2 size={21} />
            </button>
            <strong>{s ? t(s.turn === 0 ? "Ağ" : "Qara") : "…"}</strong>
            <small>
              {s?.off[0] || 0}/15
              <br />●<br />
              {s?.off[1] || 0}/15
            </small>
            <button onClick={() => setMenu(true)} aria-label={t("Oyundan çıx")}>
              <LogOut size={21} />
            </button>
          </aside>
          <div className="nd-half nd-half-right">
            {tray(0)}
            <div className="nd-row nd-top">
              {Array.from({ length: 6 }, (_, i) => point(5 - i))}
            </div>
            <div className="nd-row nd-bottom">
              {Array.from({ length: 6 }, (_, i) => point(18 + i))}
            </div>
          </div>
          {showDice && (
            <div
              className={`nd-floating-dice nd-thrower-${thrower}`}
              aria-live="polite"
            >
              <div className="nd-dice">
                {s.roll.map((value, index) => (
                  <NardeDie
                    key={`${rollKey}:${index}`}
                    player={thrower}
                    value={value}
                    index={index}
                    rolling={diceAnimating && !reduceMotion}
                  />
                ))}
              </div>
            </div>
          )}
          {s && intro && (
            <>
              {([0, 1] as const)
                .filter((player) => introStep >= player)
                .map((player) => (
                  <div
                    key={player}
                    className={`nd-floating-dice nd-thrower-${player} nd-qualifying-die`}
                  >
                    <NardeDie
                      player={player}
                      value={s.opening[player]}
                      rolling={!reduceMotion && introStep === player}
                    />
                  </div>
                ))}
              <span className="nd-opening-label" role="status">
                {introStep === 2
                  ? t("{0} başlayır", [
                      color(s.opening[0] > s.opening[1] ? 0 : 1),
                    ])
                  : t("Başlanğıc zəri")}
              </span>
            </>
          )}
          {s &&
            !intro &&
            s.outcome === "playing" &&
            !s.dice.length &&
            !s.awaitingEnd && (
              <button
                className={`nd-roll-button nd-next-thrower-${s.turn}`}
                disabled={!enabled}
                onClick={() => {
                  setSelected(null);
                  void a.move({ kind: "roll" });
                }}
              >
                {t("Zər at")}
              </button>
            )}
          {options.length > 0 && !intro && (
            <div className="nd-move-choices">
              {options.map((m) => (
                <button
                  key={m.die}
                  disabled={!enabled}
                  onClick={() => {
                    void slide(m.from, m.to, true);
                    setSelected(null);
                  }}
                >
                  {m.die} →{" "}
                  {m.to >= 24 ? t("Çıxar") : ((m.to + s!.turn * 12) % 24) + 1}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <GameVictory
        message={
          !!result &&
          !botAnimating &&
          (remote
            ? result.winner === remote.me
            : a.friend || result.winner === 0) &&
          t("Qalib gəldin!")
        }
        soundOnly
      />
      {result && !botAnimating && (
        <div className="nd-result" role="status">
          <h2>
            {t(
              result.winner === 0
                ? result.mars
                  ? "Ağlar mars ilə qazandı!"
                  : "Ağlar qazandı!"
                : result.mars
                  ? "Qaralar mars ilə qazandı!"
                  : "Qaralar qazandı!",
            )}
          </h2>
          <button
            onClick={() => {
              a.reset();
              setIntroVersion((v) => v + 1);
              setSelected(null);
            }}
          >
            {t("Yenidən")}
          </button>
          <button
            onClick={() => (remote ? remote.leave() : router.push(currentPlayHref("/oyna")))}
          >
            {t("Oyundan çıx")}
          </button>
        </div>
      )}
      {a.error && a.error !== "Gediş düzgün deyil." && (
        <DismissibleNotice message={t(a.error)} onClose={a.clearError}>
          {a.uncertain && (
            <button onClick={() => void a.sync()}>
              {t("Vəziyyəti yenilə")}
            </button>
          )}
        </DismissibleNotice>
      )}
      <Dialog
        open={menu}
        onClose={() => setMenu(false)}
        title={t("Oyun menyusu")}
      >
        <p>{t("Daşı seç, sonra işıqlanan xanaya toxun.")}</p>
        <p>{t("Daşları vurmaq olmur. 15 daşı evə çatdır və birinci çıxar.")}</p>
        {a.offer && (
          <p>
            {a.offer.gift_name} · {t("TEST kodları real hədiyyə deyil.")}
          </p>
        )}
        <button className="button" onClick={() => setMenu(false)}>
          {t("Davam et")}
        </button>
        <button
          className="button button-light"
          disabled={!!remote || a.busy || (reward && !a.offer)}
          onClick={() => {
            a.reset();
            setSelected(null);
            setIntroVersion((v) => v + 1);
            setMenu(false);
          }}
        >
          {t(s ? "Yenidən" : "Sıfırdan başla")}
        </button>
        <button
          className="button button-light"
          onClick={() => router.push(currentPlayHref("/oyna"))}
        >
          {t("Oyundan çıx")}
        </button>
        {a.uncertain && (
          <button className="button button-light" onClick={() => void a.sync()}>
            {t("Vəziyyəti yenilə")}
          </button>
        )}
        {reward && <RewardWallet refresh={a.view?.award ? 1 : 0} />}
      </Dialog>
    </section>
  );
}
