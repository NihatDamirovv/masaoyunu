"use client";
import { playFetch } from "@/lib/play-routing";
import { GameVictory } from "./game-victory";
import { selectedDifficulty } from "@/lib/selected-difficulty";
import { vibrateGame } from "@/lib/game-vibration";
import { gameSound } from "@/lib/game-sound";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { PlayLink as Link } from "./play-link";
import { ArrowLeft, RotateCcw } from "lucide-react";
import { useGridDrag } from "./use-grid-drag";
import "./classic-games.css";
import "./table-interactions.css";
import "./puzzle-boards.css";
import {
  newBlock,
  placeBlock,
  shapes,
  fits,
  type BlockState,
  type BlockDifficulty,
} from "@/lib/games/block";
import { usePreferences } from "./preferences";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
const labels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
export function BlockMaster({ reward = false }: { reward?: boolean }) {
  const { t, reduceMotion, preferences } = usePreferences();
  const [state, setState] = useState<BlockState | null>(null),
    [selected, setSelected] = useState(0),
    [difficulty, setDifficulty] = useState<BlockDifficulty>("easy"),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [ready, setReady] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [tick, setTick] = useState(0),
    [gain, setGain] = useState(0),
    [record, setRecord] = useState(0);
  const lock = useRef(false),
    startId = useRef<string | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const path = "/api/reward-games/block-master";
  useEffect(() => {
    if (!state) return;
    const key = `masaoyunu:block-best:${state.difficulty}`;
    try {
      const stored = Number(localStorage.getItem(key)) || 0;
      const best = Math.max(stored, state.score);
      if (best > stored) localStorage.setItem(key, String(best));
      setRecord(best);
    } catch {
      setRecord((best) => Math.max(best, state.score));
    }
  }, [state?.difficulty, state?.score]);
  async function request(input?: unknown) {
    const r = await playFetch(path, {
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
    setState(v?.block || null);
    setSelected(Math.max(0, v?.block?.tray.findIndex((x) => x !== null) ?? 0));
    if (v?.award) window.dispatchEvent(new Event("masa:reward"));
  }
  useEffect(() => {
    let alive = true;
    if (reward) {
      request()
        .then((d) => {
          if (alive) {
            setOffer(d.offer);
            adopt(d.session);
          }
        })
        .catch((e) => {
          if (alive) setError(e.message);
        })
        .finally(() => {
          if (alive) setReady(true);
        });
    } else {
      setState(
        (() => {
          const level = selectedDifficulty(window.masaGameSearch);
          setDifficulty(level);
          return newBlock(level);
        })(),
      );
      setReady(true);
    }
    return () => {
      alive = false;
    };
  }, [reward]);
  async function act(input: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const d = await request(input);
      if (input.action === "move" && d.block) {
        gameSound("block-master", "move", preferences.volume);
        vibrateGame(preferences.vibration, d.block.cleared.length ? "clear" : "piece");
      }
      setGain(
        input.action === "move"
          ? (d.block?.score ?? 0) - (state?.score ?? 0)
          : 0,
      );
      adopt(d);
      setTick((x) => x + 1);
      setUncertain(false);
      if (input.action === "start") startId.current = null;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Xəta baş verdi");
      setUncertain(true);
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  function start() {
    setGain(0);
    if (reward) {
      startId.current ??= browserRequestId();
      act({ action: "start", request_id: startId.current, restart: true });
    } else {
      setState(newBlock(difficulty));
      setSelected(0);
      setTick((x) => x + 1);
    }
  }
  function move(index: number, piece = selected) {
    if (!state || busy || uncertain) return;
    const shape = state.tray[piece];
    if (shape == null || !fits(state.cells, shape, index)) return;
    if (reward) {
      if (!view) return;
      act({
        action: "move",
        session_id: view.id,
        version: view.version,
        request_id: browserRequestId(),
        piece,
        index,
      });
    } else {
      const next = placeBlock(state, piece, index);
      if (next) {
        gameSound("block-master", "move", preferences.volume);
        vibrateGame(preferences.vibration, next.cleared.length ? "clear" : "piece");
        setGain(next.score - state.score);
        setState(next);
        setSelected(
          Math.max(
            0,
            next.tray.findIndex((x) => x !== null),
          ),
        );
        setTick((x) => x + 1);
      }
    }
  }
  const { drag, handlers } = useGridDrag("block-cell", (piece, index) =>
    move(index, piece),
  );
  const dragShape = drag ? state?.tray[drag.piece] : null;
  const cell = drag
    ? board.current
        ?.querySelector("[data-block-cell='0']")
        ?.getBoundingClientRect()
    : undefined;
  const nextCell = drag
    ? board.current
        ?.querySelector("[data-block-cell='1']")
        ?.getBoundingClientRect()
    : undefined;
  const preview =
    state &&
    drag?.cell != null &&
    dragShape != null &&
    fits(state.cells, dragShape, drag.cell)
      ? shapes[dragShape].map(([row, col]) => drag.cell! + row * 8 + col)
      : [];
  function pieceArt(shape: number) {
    const rows = Math.max(...shapes[shape].map(([row]) => row)) + 1;
    const columns = Math.max(...shapes[shape].map(([, col]) => col)) + 1;
    return (
      <span
        className="block-piece"
        style={
          {
            "--block-tone": shape,
            "--piece-rows": rows,
            "--piece-columns": columns,
          } as CSSProperties
        }
        aria-hidden="true"
      >
        {shapes[shape].map(([row, col]) => (
          <i
            key={row * 8 + col}
            style={{ gridRow: row + 1, gridColumn: col + 1 }}
          />
        ))}
      </span>
    );
  }
  return (
    <section className="solo-page block-page block-classic block-arcade">
      <header className="puzzle-toolbar">
        <Link
          href="/oyna/block-master/secim"
          className="puzzle-icon"
          aria-label={t("Rejim seçimi")}
        >
          <ArrowLeft size={21} />
        </Link>
        <div className="puzzle-readout">
          <h1>Block Master</h1>
          <strong>{state?.score ?? 0}</strong>
        </div>
        <div className="puzzle-readout puzzle-best">
          <span>{t("Rekord")}</span>
          <strong>{record}</strong>
        </div>
        <button
          type="button"
          className="puzzle-icon"
          aria-label={t("Yenidən")}
          disabled={!ready || busy || (reward && !offer)}
          onClick={start}
        >
          <RotateCcw size={21} />
        </button>
      </header>
      <GameVictory message={state?.outcome === "won" && t("Qalib gəldin!")} />

      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>
            {offer.rule.kind === "block_score" &&
              `${t("{0} oyun xalı topla", [offer.rule.value])} · ${t(labels[offer.rule.difficulty])}`}
          </p>
          <small>{t("TEST kodları real hədiyyə deyil.")}</small>
        </div>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {!ready && <p>{t("Gözlə…")}</p>}
      {state && (
        <>
          <div className="block-level">
            <span>{t(labels[state.difficulty])}</span>
            {(state.combo ?? 0) > 1 && (
              <b className="block-combo" key={tick} role="status">
                {t("Kombo")} ×{state.combo}
              </b>
            )}
          </div>
          <div className="block-arena">
            <div
              ref={board}
              className={`block-board ${reduceMotion ? "block-still" : ""}`}
              aria-label="Block Master"
              aria-busy={busy}
            >
              {state.cells.map((cell, i) => (
                <button
                  key={i}
                  data-block-cell={i}
                  disabled={
                    busy ||
                    uncertain ||
                    state.outcome !== "playing" ||
                    !fits(state.cells, state.tray[selected] ?? -1, i)
                  }
                  aria-label={t("Xana {0}: {1}", [
                    i + 1,
                    cell ? t("dolu") : t("boş"),
                  ])}
                  onClick={() => move(i)}
                  className={`${cell ? "block-filled" : ""} ${preview.includes(i) ? "block-preview" : ""}`}
                  style={
                    {
                      "--block-tone": cell ? cell - 1 : (dragShape ?? 0),
                    } as CSSProperties
                  }
                >
                  <span
                    key={tick}
                    className={
                      state.cleared.includes(i)
                        ? "block-clear"
                        : state.placed.includes(i)
                          ? "block-place"
                          : ""
                    }
                  />
                </button>
              ))}
            </div>
            {gain > 0 && !reduceMotion && (
              <span className="block-score-gain" key={tick} aria-hidden="true">
                +{gain}
              </span>
            )}
          </div>
          <div className="block-tray">
            {state.tray.map((shape, p) => (
              <button
                key={p}
                disabled={shape === null || busy || state.outcome !== "playing"}
                aria-label={t("Blok {0}", [p + 1])}
                aria-pressed={selected === p}
                {...handlers(p, () => setSelected(p))}
              >
                {shape !== null && pieceArt(shape)}
              </button>
            ))}
          </div>
          {drag &&
            dragShape != null &&
            !preview.length &&
            cell &&
            nextCell &&
            createPortal(
              <div
                className="block-drag-ghost"
                style={
                  {
                    left: drag.x - cell.width / 2,
                    top: drag.y - cell.height / 2,
                    "--block-bit": `${cell.width}px`,
                    "--block-gap": `${nextCell.left - cell.right}px`,
                  } as CSSProperties
                }
              >
                {pieceArt(dragShape)}
              </div>,
              document.body,
            )}
          {state.outcome !== "playing" && (
            <p role="status">
              {t(
                view?.award
                  ? "Təbriklər, mükafat qazandınız!"
                  : state.outcome === "lost"
                    ? "Yer qalmadı. Yeni oyun başlat."
                    : "Qazanma limiti və ya kampaniya dəyişib.",
              )}
            </p>
          )}
          {view?.award && <strong>{view.award.code}</strong>}
        </>
      )}
      <p className="puzzle-note">
        {t("Bloku taxtaya sürüşdür və ya seçib xanaya toxun.")}
      </p>
      {!state && (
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
          onClick={() =>
            request()
              .then((d) => {
                setOffer(d.offer);
                adopt(d.session);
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
