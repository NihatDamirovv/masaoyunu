"use client";
import { playFetch } from "@/lib/play-routing";
import {
  boardMoveClasses,
  type BoardLastMoves,
} from "@/lib/games/board-last-moves";
import { GameVictory } from "./game-victory";
import "./classic-games.css";
import "./table-interactions.css";
import { useGridDrag } from "./use-grid-drag";
import { createPortal } from "react-dom";
import type { RemoteTable } from "./remote-table";
import { Dialog } from "./dialog";
import { useEffect, useRef, useState } from "react";
import {
  newChess,
  playChess,
  chessMoves,
  type ChessState,
  type ChessPiece,
} from "@/lib/games/chess";
import { usePreferences } from "./preferences";
import { useBoardVibration } from "@/lib/game-vibration";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
const glyphs = ["", "♟", "♞", "♝", "♜", "♛", "♚"];
const levels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
function ChessIcon({ piece }: { piece: number }) {
  return (
    <span
      aria-hidden="true"
      className={`classic-chess-piece ${piece > 0 ? "classic-white" : "classic-black"}`}
    >
      {glyphs[Math.abs(piece)] + "\uFE0E"}
    </span>
  );
}
type Token = { id: number; at: number; piece: ChessPiece };
export function ChessGame({
  reward = false,
  remote,
}: {
  reward?: boolean;
  remote?: RemoteTable<ChessState>;
}) {
  const { t, reduceMotion, preferences } = usePreferences();
  const [local, setLocal] = useState<ChessState | null>(null),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [difficulty, setDifficulty] = useState<ChessState["difficulty"]>("easy"),
    [friend, setFriend] = useState(false),
    [path, setPath] = useState<number[]>([]),
    [tokens, setTokens] = useState<Token[]>([]),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    alive = useRef(true),
    startId = useRef<string | null>(null),
    counter = useRef(0);
  const [promotionPath, setPromotionPath] = useState<number[] | null>(null);
  const [animatedMoves, setAnimatedMoves] = useState<BoardLastMoves | null>(
    null,
  );
  const state = remote?.state ?? (reward ? view?.chess : local);
  useBoardVibration(preferences.vibration, state);
  const together = friend || !!remote;
  const flipped = remote?.player === 1;
  const position = (i: number) => (flipped ? 63 - i : i);
  const turnLocked =
    !!remote &&
    (remote.locked || state?.turn !== (remote.player === 0 ? 1 : -1));
  function paint(cells: ChessPiece[], reset = false) {
    setTokens((old) => {
      const left = reset ? [] : [...old],
        next: Token[] = [];
      for (let at = 0; at < 64; at++)
        if (cells[at]) {
          let n = left.findIndex(
            (p) => p.at === at && Math.sign(p.piece) === Math.sign(cells[at]),
          );
          if (n >= 0) next.push({ ...left.splice(n, 1)[0], piece: cells[at] });
          else next.push({ id: -1, at, piece: cells[at] });
        }
      for (const token of next)
        if (token.id === -1) {
          const n = left.findIndex(
            (p) => Math.sign(p.piece) === Math.sign(token.piece),
          );
          token.id = n >= 0 ? left.splice(n, 1)[0].id : ++counter.current;
        }
      return next;
    });
  }
  async function request(input?: Record<string, unknown>) {
    const r = await playFetch("/api/reward-games/chess", {
      method: input ? "POST" : "GET",
      cache: "no-store",
      headers: input ? { "Content-Type": "application/json" } : undefined,
      body: input ? JSON.stringify(input) : undefined,
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.error);
    return d;
  }
  function adopt(v: DuelView | null) {
    setView(v);
    if (v?.award) window.dispatchEvent(new Event("masa:reward"));
  }
  useEffect(() => {
    alive.current = true;
    if (remote) return;
    if (reward)
      request()
        .then((d) => {
          if (alive.current) {
            setOffer(d.offer);
            adopt(d.session);
            if (d.session) paint(d.session.chess.cells, true);
          }
        })
        .catch((e) => {
          if (alive.current) setError(e.message);
        })
        .finally(() => {
          if (alive.current) setReady(true);
        });
    else {
      const query = new URLSearchParams(window.masaGameSearch),
        d = query.get("difficulty");
      const level = d === "medium" || d === "hard" ? d : "easy",
        s = newChess(level);
      setDifficulty(level);
      setFriend(query.get("mode") === "local");
      setLocal(s);
      paint(s.cells, true);
      setReady(true);
    }
    return () => {
      alive.current = false;
    };
  }, [reward, !!remote]);
  useEffect(() => {
    if (remote) {
      paint(remote.state.cells);
      setPath([]);
    }
  }, [remote?.state.moves]);
  async function animate(s: ChessState) {
    if (!reduceMotion)
      for (const [step, frame] of s.frames.entries()) {
        setAnimatedMoves(
          s.frames.length > 1 && step === 0
            ? { white: s.lastMoves?.white, black: state?.lastMoves?.black }
            : (s.lastMoves ?? {}),
        );
        if (!alive.current) return;
        paint(frame);
        await new Promise((r) => setTimeout(r, 300));
      }
    if (alive.current) {
      paint(s.cells);
      setAnimatedMoves(null);
    }
  }
  async function act(input: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setPath([]);
    setError("");
    try {
      const v: DuelView = await request(input);
      if (!alive.current) return;
      if (input.action === "move") await animate(v.chess!);
      else paint(v.chess!.cells, true);
      if (alive.current) {
        adopt(v);
        setUncertain(false);
        if (input.action === "start") startId.current = null;
      }
    } catch (e) {
      if (alive.current) {
        setError(e instanceof Error ? e.message : "Xəta baş verdi");
        setUncertain(true);
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  async function move(fullPath: number[], promotion = "q") {
    if (!state || lock.current || uncertain || turnLocked) return;
    if (remote) {
      remote.move({ path: fullPath, promotion });
      setPath([]);
      return;
    }
    if (reward && view) {
      await act({
        action: "move",
        session_id: view.id,
        version: view.version,
        request_id: browserRequestId(),
        path: fullPath,
        promotion,
      });
      return;
    }
    if (!local) return;
    const next = playChess(local, fullPath, !friend, Math.random, promotion);
    if (next) {
      lock.current = true;
      setBusy(true);
      setPath([]);
      await animate(next);
      if (alive.current) {
        setLocal(next);
        setBusy(false);
      }
      lock.current = false;
    }
  }
  const legal = state?.outcome === "playing" ? chessMoves(state) : [];
  const choices = legal.filter((m) => path.every((at, n) => m.path[n] === at));
  const targets = path.length
    ? new Set(choices.map((m) => m.path[path.length]))
    : new Set<number>();
  function choose(i: number, starting = path) {
    if (busy || uncertain || !state || turnLocked || promotionPath) return;
    const candidates = legal.filter((m) =>
      starting.every((at, n) => m.path[n] === at),
    );
    if (
      starting.length &&
      candidates.some((m) => m.path[starting.length] === i)
    ) {
      const next = [...starting, i],
        complete = candidates.find(
          (m) =>
            m.path.length === next.length &&
            m.path.every((at, n) => at === next[n]),
        );
      if (
        complete &&
        Math.abs(state.cells[next[0]]) === 1 &&
        (next[1] < 8 || next[1] >= 56)
      )
        setPromotionPath(next);
      else if (complete) void move(next);
      else setPath(next);
    } else if (starting.length <= 1 && legal.some((m) => m.path[0] === i))
      setPath([i]);
  }
  const canDrag = (index: number) =>
    !busy &&
    !uncertain &&
    !turnLocked &&
    (path.length > 1
      ? path.at(-1) === index
      : legal.some((move) => move.path[0] === index));
  const { drag, handlers } = useGridDrag(
    "classic-square",
    (from, to) => {
      if (!canDrag(from) || from === to) return;
      const starting = path.length > 1 ? path : [from];
      if (
        legal.some(
          (move) =>
            starting.every((at, n) => move.path[n] === at) &&
            move.path[starting.length] === to,
        )
      )
        choose(to, starting);
    },
    0,
  );
  const draggedPiece = drag
    ? (state?.cells[path.length > 1 ? path[0] : drag.piece] ?? 0)
    : 0;
  function start() {
    if (lock.current) return;
    setPath([]);
    if (reward) {
      startId.current ??= browserRequestId();
      void act({ action: "start", request_id: startId.current, restart: true });
    } else {
      const next = newChess(difficulty);
      setLocal(next);
      paint(next.cells, true);
    }
  }
  const squareName = (i: number) => "abcdefgh"[i % 8] + (8 - Math.floor(i / 8));
  return (
    <section
      className={`solo-page chess-page draughts-page ${reduceMotion ? "draughts-still" : ""}`}
    >
      <h1>{t("Şahmat")}</h1>
      <GameVictory
        message={
          !busy &&
          (remote
            ? state?.outcome === (remote.player === 0 ? "won" : "lost")
            : state?.outcome === "won" ||
              (friend && state?.outcome === "lost")) &&
          t(
            together
              ? state?.outcome === "won"
                ? "Player 1 qalib gəldi!"
                : "Player 2 qalib gəldi!"
              : "Qalib gəldin!",
          )
        }
      />

      <p>{t("Şahmat · 8×8")}</p>
      <p>
        {t(
          "Fiquru seç, sonra işarələnmiş xanaya toxun. Məqsəd rəqib şahını mat etməkdir.",
        )}
      </p>

      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>
            {t("Qələbə: 100 xal")} ·{" "}
            {offer.rule.kind === "chess_win" &&
              t(levels[offer.rule.difficulty])}
          </p>
          <small>{t("TEST kodları real hədiyyə deyil.")}</small>
        </div>
      )}
      <Dialog
        open={!!promotionPath && !turnLocked}
        onClose={() => setPromotionPath(null)}
        title={t("Piyada çevrilməsi")}
      >
        <div className="chess-promotion">
          {(
            [
              ["q", 5, "Vəzir"],
              ["r", 4, "Top"],
              ["b", 3, "Fil"],
              ["n", 2, "At"],
            ] as const
          ).map(([choice, piece, label]) => (
            <button
              type="button"
              key={choice}
              aria-label={t(label)}
              onClick={() => {
                if (!promotionPath) return;
                void move(promotionPath, choice);
                setPromotionPath(null);
              }}
            >
              <ChessIcon piece={piece * (state?.turn ?? 1)} />
              <small>{t(label)}</small>
            </button>
          ))}
        </div>
      </Dialog>
      {state?.check && <p role="status">{t("Şah!")}</p>}
      {error && <p role="alert">{t(error)}</p>}
      {!ready && !remote && <p>{t("Gözlə…")}</p>}
      {remote?.status && <p role="status">{t(remote.status)}</p>}
      {state && (
        <>
          <div className="solo-stats">
            <strong>
              {t("Hesab")}: {state.score}
            </strong>
            <span>
              {t("Gediş")}: {state.moves} ·{" "}
              {t(
                remote
                  ? "Onlayn otaq"
                  : friend
                    ? "Eyni telefonda"
                    : levels[state.difficulty],
              )}
            </span>
          </div>
          <p role="status" aria-live="polite">
            {busy
              ? t("Gözlə…")
              : state.outcome !== "playing"
                ? t(
                    view?.award
                      ? "Təbriklər, mükafat qazandınız!"
                      : state.outcome === "draw"
                        ? "Heç-heçə"
                        : state.outcome === "won"
                          ? together
                            ? "Player 1 qalib gəldi!"
                            : "Qalib gəldin!"
                          : together
                            ? "Player 2 qalib gəldi!"
                            : "Bu dəfə alınmadı.",
                  )
                : t(
                    state.turn === 1
                      ? "Player 1 növbədədir"
                      : "Player 2 növbədədir",
                  )}{" "}
            {view?.award?.code}
          </p>
          <div
            className="draughts-play-board"
            role="group"
            aria-label={t("Şahmat taxtası")}
            aria-busy={busy}
          >
            {Array.from({ length: 64 }, (_, visualIndex) => {
              const i = position(visualIndex);
              return (
                <button
                  key={i}
                  data-classic-square={i}
                  data-piece-source={canDrag(i) || undefined}
                  className={`draughts-square ${(Math.floor(i / 8) + (i % 8)) % 2 ? "dark" : "light"} ${path.at(-1) === i ? "selected" : ""} ${targets.has(i) ? "target" : ""} ${boardMoveClasses(animatedMoves ?? state.lastMoves, i)}`}
                  disabled={
                    busy ||
                    turnLocked ||
                    uncertain ||
                    (!targets.has(i) && !canDrag(i))
                  }
                  aria-label={`${squareName(i)} · ${t(state.cells[i] > 0 ? "Ağ daş" : state.cells[i] < 0 ? "Qara daş" : "Boş xana")}${state.cells[i] ? " · " + glyphs[Math.abs(state.cells[i])] : ""}`}
                  aria-pressed={path.at(-1) === i}
                  {...handlers(i, () => choose(i), canDrag(i))}
                >
                  <span>
                    {visualIndex >= 56
                      ? squareName(i)[0]
                      : visualIndex % 8 === 0
                        ? 8 - Math.floor(i / 8)
                        : ""}
                  </span>
                  {path.includes(i) && <small>{path.indexOf(i) + 1}</small>}
                </button>
              );
            })}
            <div className="draughts-pieces" aria-hidden="true">
              {tokens.map((p) => (
                <span
                  key={p.id}
                  className={`draughts-piece ${p.piece > 0 ? "white" : "black"}`}
                  style={{
                    left: `${(position(p.at) % 8) * 12.5}%`,
                    top: `${Math.floor(position(p.at) / 8) * 12.5}%`,
                    transitionTimingFunction: `steps(${Math.round(preferences.fps * 0.24)})`,
                  }}
                >
                  {<ChessIcon piece={p.piece} />}
                </span>
              ))}
            </div>
          </div>
          {drag &&
            draggedPiece !== 0 &&
            createPortal(
              <span
                className="classic-piece-ghost"
                style={{ left: drag.x, top: drag.y }}
                aria-hidden="true"
              >
                <ChessIcon piece={draggedPiece} />
              </span>,
              document.body,
            )}
          {path.length > 1 && (
            <button
              className="button button-light"
              disabled={busy}
              onClick={() => setPath([])}
            >
              {t("Seçimi ləğv et")}
            </button>
          )}
          <p className="m-caption">
            {t("Rokirovka, keçiddə vurma və piyada çevrilməsi dəstəklənir.")}
          </p>
          <p className="m-caption">
            {t(
              "Pat, üç təkrar mövqe, 50 gediş və yetərsiz material heç-heçə sayılır.",
            )}
          </p>
        </>
      )}
      {!remote && (
        <button
          className="button button-primary"
          disabled={!ready || busy || (reward && !offer)}
          onClick={start}
        >
          {t(state ? "Yenidən" : "Sıfırdan başla")}
        </button>
      )}
      {uncertain && (
        <button
          className="button button-light"
          disabled={busy}
          onClick={() =>
            request()
              .then((d) => {
                adopt(d.session);
                setOffer(d.offer);
                if (d.session) paint(d.session.chess.cells, true);
                setPath([]);
                setUncertain(false);
                setError("");
              })
              .catch((e) => setError(e.message))
          }
        >
          {t("Vəziyyəti yenilə")}
        </button>
      )}
      {reward && <RewardWallet refresh={view?.award ? 1 : 0} />}
    </section>
  );
}
