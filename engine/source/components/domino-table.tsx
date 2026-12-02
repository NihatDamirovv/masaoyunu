"use client";
import { Pass } from "../../offline-games";
import { currentPlayHref } from "@/lib/play-routing";
import { PlayLink } from "./play-link";
import { GameVictory } from "./game-victory";
import "./domino-table.css";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  useRef,
  type CSSProperties,
  type ReactNode,
} from "react";
import {
  newMatch,
  matchMove,
  matchBot,
  matchView,
  ends,
  handChoices,
  type Match,
  type DominoVariant,
} from "@/lib/games/domino-match";
import { dominoTiles } from "@/lib/games/domino";
import { DominoFace } from "./domino-face";
import { usePreferences } from "./preferences";
import { dominoImpact, unlockDominoAudio } from "@/lib/domino-audio";
import { vibrateGame } from "@/lib/game-vibration";

const botPause = 1000;
const dealDuration = 760;

export function DominoTable({
  variant,
  count,
  difficulty,
  local = false,
}: {
  local?: boolean;
  variant: DominoVariant;
  count: number;
  difficulty: "easy" | "medium" | "hard";
}) {
  const { t } = usePreferences();
  const router = useRouter();
  const [state, setState] = useState<Match | null>(null);
  const [viewing, setViewing] = useState<number | null>(null);
  useEffect(() => {
    setState(newMatch(variant, count));
  }, [variant, count]);
  function act(input: Record<string, unknown>) {
    setState((s) => (s ? matchMove(s, local ? s.turn : 0, input) || s : s));
  }
  useEffect(() => {
    if (local || !state || state.phase !== "play" || state.turn === 0) return;
    const timer = setTimeout(() => {
      const c = matchBot(state, difficulty);
      setState((s) =>
        s === state
          ? matchMove(
              s,
              s.turn,
              c ? { kind: "play", ...c } : { kind: "draw" },
            ) || s
          : s,
      );
    }, botPause);
    return () => clearTimeout(timer);
  }, [state, difficulty, local]);
  if (!state) return <p role="status">{t("Gözlə…")}</p>;
  const seat = local ? state.turn : 0;
  if (local && viewing !== seat && state.phase === "play") return <Pass player={seat} name={"Player " + (seat + 1)} onContinue={() => setViewing(seat)} />;
  return (
    <DominoBoard key={seat}
      view={matchView(state, seat)}
      names={state.hands.map((_, i) => (local || i === 0 ? "Player " + (i + 1) : "Bot " + i))}
      act={act}
      leave={() => router.push(currentPlayHref("/oyna/domino/secim"))}
    />
  );
}
export function DominoBoard({
  view: state,
  names,
  act,
  leave,
  locked = false,
  offline = false,
  status,
}: {
  view: ReturnType<typeof matchView>;
  names: string[];
  act: (input: Record<string, unknown>) => void;
  leave: () => void;
  locked?: boolean;
  offline?: boolean;
  status?: ReactNode;
}) {
  const { t, preferences, reduceMotion } = usePreferences();
  const [selected, setSelected] = useState<number | null>(null);
  const [group, setGroup] = useState(false);
  const [draft, setDraft] = useState<{ id: number; side: number }[]>([]);
  const [ghost, setGhost] = useState<{
    id: number;
    x: number;
    y: number;
  } | null>(null);
  const pointer = useRef<{
    id: number;
    pointerId: number;
    x: number;
    y: number;
    drag: boolean;
  } | null>(null);
  const suppressClick = useRef(false);
  const [dealing, setDealing] = useState(false);
  const { me, variant, scores } = state,
    view = state,
    count = state.counts.length;
  const legal = handChoices(state, state.hand);
  const myTurn = !locked && state.phase === "play" && state.turn === me;
  const enabled = myTurn && !dealing;
  const tilesOnTable =
    state.chain.length + state.arms.reduce((n, arm) => n + arm.length, 0);
  const previous = useRef({ round: state.round, count: tilesOnTable });
  useEffect(() => {
    if (
      previous.current.round === state.round &&
      previous.current.count < tilesOnTable
    ) {
      dominoImpact(preferences.volume);
      vibrateGame(preferences.vibration, "piece");
    }
    previous.current = { round: state.round, count: tilesOnTable };
  }, [state.round, tilesOnTable, preferences.volume, preferences.vibration]);

  useEffect(() => {
    if (
      reduceMotion ||
      tilesOnTable ||
      !state.counts.every((amount) => amount === 7)
    ) {
      setDealing(false);
      return;
    }
    setDealing(true);
    const timer = setTimeout(() => setDealing(false), dealDuration);
    return () => clearTimeout(timer);
  }, [state.round, reduceMotion]);

  const seatSlot = (player: number) => {
    const slot = (player - me + count) % count;
    return count === 2 && slot === 1 ? 2 : count === 3 && slot === 2 ? 3 : slot;
  };
  function placeTiles(input: Record<string, unknown>) {
    if (enabled) act({ kind: "play", ...input });
  }

  const play = (id: number, side: number) => {
    if (!enabled || !legal.some((c) => c.id === id && c.side === side)) return;
    if (group) {
      const d = dominoTiles[id];
      if (d.a !== d.b) return;
      setDraft((current) => [
        ...current.filter((move) => move.id !== id && move.side !== side),
        { id, side },
      ]);
    } else placeTiles({ id, side });
    setSelected(null);
  };
  const openEnds = ends(state);
  const combined = openEnds.reduce((sum, end) => {
    const move = draft.find((m) => m.side === end.side);
    return sum + (move ? dominoTiles[move.id].a * 2 : end.value);
  }, 0);
  function target(side: number) {
    const end = openEnds.find((e) => e.side === side);
    if (!end && (state.chain.length || side !== 1)) return null;
    const staged = draft.find((m) => m.side === side);
    const valid =
      selected !== null &&
      legal.some((c) => c.id === selected && c.side === side);
    return (
      <button
        type="button"
        data-domino-end={side}
        disabled={!enabled || !valid}
        className={`dm-target ${valid || staged || (enabled && !end) ? "dm-target-visible" : ""} ${valid ? "dm-valid" : ""}`}
        aria-label={
          end
            ? `${t(["Sol uc", "Sağ uc", "Yuxarı uc", "Aşağı uc"][side])} ${end.pip}`
            : t("İlk daşı qoy")
        }
        onClick={() => selected !== null && play(selected, side)}
      >
        {staged ? tile(staged.id) : <span aria-hidden="true" />}
      </button>
    );
  }
  const spinnerIndex = state.chain.findIndex((d) => d.id === state.spinner);
  const renderTiles = (tiles: Match["chain"]) =>
    tiles.map((d) => (
      <span
        key={d.id}
        className={`dm-stone ${d.a === d.b ? "dm-double" : ""} ${state.lastPlaced?.includes(d.id) ? "dm-last-tile" : ""}`}
        aria-label={`${d.a}–${d.b}`}
      >
        <DominoFace a={d.a} b={d.b} />
      </span>
    ));
  function tile(id: number) {
    const d = dominoTiles[id];
    return <DominoFace a={d.a} b={d.b} />;
  }
  return (
    <section
      className={`dm-room ${dealing ? "dm-dealing" : ""}`}
      onPointerDownCapture={unlockDominoAudio}
      onKeyDownCapture={unlockDominoAudio}
    >
      <GameVictory
        message={
          state.phase === "finished" &&
          state.winner === (count === 4 ? me % 2 : me) &&
          t("Qalib gəldin!")
        }
      />

      <header className="dm-toolbar">
        <PlayLink href="/oyna/domino/secim">←</PlayLink>
        <strong>{variant === "101" ? "101" : "Telefon 365"}</strong>
        <span>
          {t("Raund")} {state.round}
        </span>
        <button
          onClick={() => {
            if (confirm(t("Oyundan çıxmaq istəyirsən?"))) leave();
          }}
        >
          {t("Oyundan çıx")}
        </button>
      </header>
      <div className="dm-table">
        {view.counts.map((n, p) => (
          <div
            key={p}
            className={`dm-player dm-seat-${seatSlot(p)} ${state.turn === p && state.phase === "play" ? "dm-active" : ""}`}
          >
            <strong>{names[p]}</strong>
            <span>
              {n} {t("daş")} · {scores[count === 4 ? p % 2 : p]}/
              {variant === "101" ? 101 : 365}
            </span>
            {count === 4 && (
              <small>
                {t("Komanda")} {(p % 2) + 1}
              </small>
            )}
          </div>
        ))}
        <div className="dm-layout">
          {spinnerIndex < 0 ? (
            <div className="dm-chain">
              {target(0)}
              {renderTiles(state.chain)}
              {target(1)}
            </div>
          ) : (
            <div className="dm-cross">
              <div className="dm-up">
                {target(2)}
                {renderTiles(
                  [...state.arms[0]]
                    .reverse()
                    .map((d) => ({ ...d, a: d.b, b: d.a })),
                )}
              </div>
              <div className="dm-left">
                {target(0)}
                {renderTiles(state.chain.slice(0, spinnerIndex))}
              </div>
              <div className="dm-center">
                {renderTiles([state.chain[spinnerIndex]])}
              </div>
              <div className="dm-right">
                {renderTiles(state.chain.slice(spinnerIndex + 1))}
                {target(1)}
              </div>
              <div className="dm-down">
                {renderTiles(state.arms[1])}
                {target(3)}
              </div>
            </div>
          )}
        </div>
        <span className="dm-stock">
          {t("Bazar")}: {view.stockCount}
        </span>
        {dealing && (
          <div className="dm-deal" aria-hidden="true">
            {names.map((_, player) => (
              <div
                className={`dm-deal-seat dm-deal-seat-${seatSlot(player)}`}
                key={player}
              >
                {Array.from({ length: 7 }, (_, index) => (
                  <i
                    key={index}
                    style={
                      {
                        "--deal-delay": `${(index * count + seatSlot(player)) * 13}ms`,
                        "--deal-spread": `${(index - 3) * 4}px`,
                      } as CSSProperties
                    }
                  />
                ))}
              </div>
            ))}
          </div>
        )}
      </div>
      <div className="dm-hand">
        {view.hand.map((id, index) => (
          <button
            key={id}
            style={
              dealing ? { animationDelay: `${380 + 35 * index}ms` } : undefined
            }
            aria-label={`${dominoTiles[id].a}–${dominoTiles[id].b}`}
            disabled={
              !enabled ||
              !legal.some((move) => move.id === id) ||
              (group && dominoTiles[id].a !== dominoTiles[id].b)
            }
            className={
              selected === id || draft.some((move) => move.id === id)
                ? "dm-selected"
                : ""
            }
            onClick={() => {
              if (!suppressClick.current) setSelected(id);
              suppressClick.current = false;
            }}
            onPointerDown={(e) => {
              if (!enabled || !e.isPrimary) return;
              suppressClick.current = false;
              e.currentTarget.setPointerCapture(e.pointerId);
              pointer.current = {
                id,
                pointerId: e.pointerId,
                x: e.clientX,
                y: e.clientY,
                drag: false,
              };
            }}
            onPointerMove={(e) => {
              const p = pointer.current;
              if (!p || p.pointerId !== e.pointerId || p.id !== id) return;
              if (Math.hypot(p.x - e.clientX, p.y - e.clientY) > 7)
                p.drag = true;
              if (p.drag) {
                setSelected(id);
                setGhost({ id, x: e.clientX, y: e.clientY });
              }
            }}
            onPointerCancel={(e) => {
              if (pointer.current?.pointerId !== e.pointerId) return;
              pointer.current = null;
              setGhost(null);
            }}
            onPointerUp={(e) => {
              const p = pointer.current;
              if (!p || p.pointerId !== e.pointerId) return;
              pointer.current = null;
              setGhost(null);
              if (!p.drag) return;
              suppressClick.current = true;
              setSelected(null);
              const target = document
                .elementFromPoint(e.clientX, e.clientY)
                ?.closest("[data-domino-end]");
              if (target)
                play(id, Number(target.getAttribute("data-domino-end")));
            }}
          >
            {tile(id)}
          </button>
        ))}
      </div>
      {ghost && (
        <span className="dm-drag" style={{ left: ghost.x, top: ghost.y }}>
          {tile(ghost.id)}
        </span>
      )}
      <footer className="dm-footer">
        <span>
          {dealing
            ? t("Gözlə…")
            : offline
              ? t("Bağlantı yoxdur.")
              : enabled
                ? t("Növbə səndədir")
                : state.phase === "play"
                  ? t("Rəqib oynayır…")
                  : t("Raund bitdi")}
        </span>
        {myTurn && (
          <button
            className="button"
            disabled={!enabled || !!legal.length}
            onClick={() => act({ kind: "draw" })}
          >
            {view.stockCount >
            (count === 4 ? 0 : variant === "101" && count === 2 ? 2 : 1)
              ? t("Daş çək")
              : t("Növbəni ötür")}
          </button>
        )}
        {myTurn && variant === "telefon" && state.chain.length > 0 && (
          <>
            <button
              className="button"
              disabled={!enabled}
              aria-pressed={group}
              onClick={() => {
                setGroup(!group);
                setDraft([]);
                setSelected(null);
              }}
            >
              {t(group ? "Ləğv et" : "Qoşa daşları birlikdə qoy")}
            </button>
            {group && (
              <button
                className="button button-primary"
                disabled={
                  !enabled ||
                  draft.length < 2 ||
                  combined === 0 ||
                  combined % 5 !== 0
                }
                onClick={() => {
                  placeTiles({ moves: draft });
                  setDraft([]);
                  setGroup(false);
                  setSelected(null);
                }}
              >
                {t("Təsdiqlə")} · {combined}
              </button>
            )}
          </>
        )}
        {state.phase === "round" && (
          <button
            className="button"
            disabled={locked}
            onClick={() => {
              setSelected(null);
              act({ kind: "next" });
            }}
          >
            {t("Növbəti raund")}
          </button>
        )}
        {state.phase === "finished" && (
          <strong>
            {count === 4
              ? `${t("Komanda")} ${state.winner! + 1}`
              : names[state.winner!]}{" "}
            — {t("Qalib gəldi!")}
          </strong>
        )}
        {status}
      </footer>
    </section>
  );
}
