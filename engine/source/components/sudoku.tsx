"use client";
import { playFetch } from "@/lib/play-routing";
import { GameVictory } from "./game-victory";
import { selectedDifficulty } from "@/lib/selected-difficulty";
import { useEffect, useRef, useState } from "react";
import {
  newSudoku,
  enterSudoku,
  sudokuView,
  sudokuConflicts,
  peers,
  type SudokuState,
  type SudokuDifficulty,
} from "@/lib/games/sudoku";
import { usePreferences } from "./preferences";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
const labels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
export function Sudoku({ reward = false }: { reward?: boolean }) {
  const { t, reduceMotion } = usePreferences();
  const [local, setLocal] = useState<SudokuState | null>(null),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [difficulty, setDifficulty] = useState<SudokuDifficulty>("easy"),
    [selected, setSelected] = useState(0),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    startId = useRef<string | null>(null);
  const state = reward ? view?.sudoku : local ? sudokuView(local) : null;
  async function request(input?: unknown) {
    const r = await playFetch("/api/reward-games/sudoku", {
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
    let alive = true;
    if (reward)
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
    else {
      setLocal(
        (() => {
          const level = selectedDifficulty(window.masaGameSearch);
          setDifficulty(level);
          return newSudoku(level);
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
      adopt(await request(input));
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
  function enter(value: number) {
    if (
      !state ||
      busy ||
      uncertain ||
      state.outcome !== "playing" ||
      state.givens[selected] ||
      state.cells[selected] === value
    )
      return;
    if (reward && view)
      act({
        action: "move",
        session_id: view.id,
        version: view.version,
        request_id: browserRequestId(),
        index: selected,
        value,
      });
    else if (local) {
      const next = enterSudoku(local, selected, value);
      if (next) setLocal(next);
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ["INPUT", "SELECT", "TEXTAREA"].includes(
          (e.target as HTMLElement)?.tagName,
        ) ||
        document.querySelector('[role="dialog"]')
      )
        return;
      if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        enter(Number(e.key));
      } else if (["Backspace", "Delete", "0"].includes(e.key)) {
        e.preventDefault();
        enter(0);
      } else if (
        ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
      ) {
        e.preventDefault();
        const delta = {
          ArrowLeft: -1,
          ArrowRight: 1,
          ArrowUp: -9,
          ArrowDown: 9,
        }[e.key as "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown"]!;
        setSelected((i) => Math.max(0, Math.min(80, i + delta)));
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [state, selected, busy, uncertain]);
  function start() {
    setSelected(0);
    if (reward) {
      startId.current ??= browserRequestId();
      act({ action: "start", request_id: startId.current, restart: true });
    } else setLocal(newSudoku(difficulty));
  }
  const conflicts = state ? sudokuConflicts(state.cells) : [];
  return (
    <section
      className={`solo-page sudoku-page ${reduceMotion ? "sudoku-still" : ""}`}
    >
      <h1>Sudoku</h1>
      <GameVictory message={state?.outcome === "won" && t("Qalib gəldin!")} />

      <p>
        {t("Hər sətir, sütun və 3×3 hissədə 1–9 rəqəmləri təkrarlanmamalıdır.")}
      </p>
      <p>
        {t("Xananı seç, sonra rəqəmə toxun. Tam düzgün həll 100 xal verir.")}
      </p>

      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>
            {t("Tam düzgün həll: 100 xal")} ·{" "}
            {offer.rule.kind === "sudoku_complete" &&
              t(labels[offer.rule.difficulty])}
          </p>
          <small>{t("TEST kodları real hədiyyə deyil.")}</small>
        </div>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {!ready && <p>{t("Gözlə…")}</p>}
      {state && (
        <>
          <div className="solo-stats">
            <strong>
              {t("Hesab")}: {state.score}
            </strong>
            <span>
              {t(labels[state.difficulty])} ·{" "}
              {state.cells.filter(Boolean).length}/81
            </span>
          </div>
          <div
            className="sudoku-play-board"
            role="group"
            aria-label="Sudoku"
            aria-busy={busy}
          >
            {state.cells.map((v, i) => (
              <button
                key={i}
                aria-label={t("Xana {0}: {1}", [i + 1, v || t("boş")])}
                aria-pressed={i === selected}
                disabled={busy || state.outcome !== "playing"}
                className={`${state.givens[i] ? "sudoku-given" : ""} ${peers(i, selected) ? "sudoku-peer" : ""} ${v && v === state.cells[selected] ? "sudoku-same" : ""} ${conflicts[i] ? "sudoku-error" : ""}`}
                onClick={() => setSelected(i)}
              >
                <span key={v}>{v || ""}</span>
              </button>
            ))}
          </div>
          <div className="sudoku-pad">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
              <button
                key={n}
                disabled={
                  busy ||
                  uncertain ||
                  !!state.givens[selected] ||
                  state.outcome !== "playing"
                }
                onClick={() => enter(n)}
              >
                {n}
              </button>
            ))}
          </div>
          <button
            className="button button-light"
            disabled={
              busy ||
              uncertain ||
              !!state.givens[selected] ||
              state.outcome !== "playing"
            }
            onClick={() => enter(0)}
          >
            {t("Xananı təmizlə")}
          </button>
          {conflicts.some(Boolean) && (
            <p role="status">{t("Təkrarlanan rəqəmləri yoxla.")}</p>
          )}
          {state.outcome === "won" && (
            <p role="status">
              {t(
                view?.award
                  ? "Təbriklər, mükafat qazandınız!"
                  : "Sudoku həll edildi!",
              )}
              {view?.award && ` ${view.award.code}`}
            </p>
          )}
        </>
      )}
      <button
        className="button button-primary"
        disabled={!ready || busy || (reward && !offer)}
        onClick={start}
      >
        {t(state ? "Yenidən" : "Sıfırdan başla")}
      </button>
      {uncertain && (
        <button
          className="button button-light"
          onClick={() =>
            request()
              .then((d) => {
                adopt(d.session);
                setOffer(d.offer);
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
