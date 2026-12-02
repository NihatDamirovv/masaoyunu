"use client";
import { playFetch } from "@/lib/play-routing";
import { GameVictory } from "./game-victory";
import "./classic-games.css";
import { selectedDifficulty } from "@/lib/selected-difficulty";
import { useEffect, useRef, useState } from "react";
import {
  newPuzzle,
  movePuzzle,
  mineChordTargets,
  puzzleView,
  type PuzzleGame,
  type PuzzleLevel,
  type PuzzleState,
} from "@/lib/games/puzzle-trio";
import { usePreferences } from "./preferences";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
import { MineCell } from "./mine-cell";
import { PlayLink as Link } from "./play-link";
import { ArrowLeft, Bomb, Flag, RotateCcw, Shovel } from "lucide-react";
import { gameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import "./puzzle-boards.css";
const names = {
    mines: "Mina axtarışı",
    lights: "İşıqları söndür",
    "code-breaker": "Şifrəni tap",
  },
  levels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
export function PuzzleTrio({
  game,
  reward = false,
}: {
  game: PuzzleGame;
  reward?: boolean;
}) {
  const { t, reduceMotion, preferences } = usePreferences();
  const [local, setLocal] = useState<PuzzleState | null>(null),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [difficulty, setDifficulty] = useState<PuzzleLevel>("easy"),
    [boardRevision, setBoardRevision] = useState(0),
    [digits, setDigits] = useState([0, 0, 0, 0]),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const [mineMode, setMineMode] = useState<"reveal" | "flag">("reveal");
  const alive = useRef(true),
    lock = useRef(false),
    startId = useRef<string | null>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const state = reward ? view?.puzzle : local ? puzzleView(local) : null;
  const mineBefore = useRef<typeof state>(null);
  useEffect(() => {
    const before = mineBefore.current;
    mineBefore.current = state;
    if (game !== "mines" || !before || !state || state.moves <= before.moves)
      return;
    if (state.flags.some((index) => !before.flags.includes(index))) {
      gameSound("mines", "flag", preferences.volume);
      vibrateGame(preferences.vibration, "flag");
    } else if (state.outcome === "lost") {
      vibrateGame(preferences.vibration, "hit");
    } else if (state.outcome === "playing" && state.opened.length > before.opened.length) {
      vibrateGame(preferences.vibration, "tap");
    }
  }, [game, state, preferences.volume, preferences.vibration]);
  async function request(input?: Record<string, unknown>) {
    const r = await playFetch("/api/reward-games/" + game, {
      method: input ? "POST" : "GET",
      cache: "no-store",
      headers: input ? { "Content-Type": "application/json" } : undefined,
      body: input ? JSON.stringify(input) : undefined,
    });
    const d = await r.json();
    if (!r.ok) throw Error(d.error);
    return d;
  }
  function adopt(v: DuelView | null, resetDigits = false) {
    setView(v);
    if (v?.puzzle)
      setDigits((old) =>
        resetDigits || old.length !== v.puzzle!.size
          ? Array(v.puzzle!.size).fill(0)
          : old,
      );
    if (v?.award) window.dispatchEvent(new Event("masa:reward"));
  }
  useEffect(() => {
    alive.current = true;
    if (reward)
      request()
        .then((d) => {
          if (alive.current) {
            adopt(d.session);
            setOffer(d.offer);
          }
        })
        .catch((e) => {
          if (alive.current) setError(e.message);
        })
        .finally(() => {
          if (alive.current) setReady(true);
        });
    else {
      const s = (() => {
        const level = selectedDifficulty(window.masaGameSearch);
        setDifficulty(level);
        return newPuzzle(game, level);
      })();
      setLocal(s);
      setDigits(Array(s.size).fill(0));
      setReady(true);
    }
    return () => {
      alive.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, [game, reward]);
  async function act(input: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const d = await request(input);
      if (alive.current) {
        adopt(d, input.action === "start");
        setUncertain(false);
        if (input.action === "start") startId.current = null;
      }
      if (!reduceMotion) await new Promise((r) => setTimeout(r, 320));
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
  function move(input: Record<string, unknown>) {
    if (lock.current || uncertain || !state) return;
    if (reward && view)
      void act({
        action: "move",
        session_id: view.id,
        version: view.version,
        request_id: browserRequestId(),
        ...input,
      });
    else if (local) {
      const next = movePuzzle(local, input);
      if (next) {
        setLocal(next);
        setError("");
        if (!reduceMotion && game !== "mines") {
          lock.current = true;
          setBusy(true);
          timer.current = setTimeout(() => {
            lock.current = false;
            if (alive.current) setBusy(false);
          }, 320);
        }
      }
    }
  }
  function start() {
    if (lock.current) return;
    if (reward) {
      startId.current ??= browserRequestId();
      void act({ action: "start", request_id: startId.current, restart: true });
    } else {
      const s = newPuzzle(game, difficulty);
      setLocal(s);
      setDigits(Array(s.size).fill(0));
    }
    setBoardRevision((revision) => revision + 1);
    setMineMode("reveal");
    setError("");
  }
  const instructions =
    game === "mines"
      ? "Minalara toxunmadan bütün təhlükəsiz xanaları aç. İlk açılan xana təhlükəsizdir."
      : game === "lights"
        ? "Xanaya toxun: həmin işıq və yanındakı dörd qonşu dəyişir. Hamısını söndür."
        : "0–5 rəqəmlərindən gizli şifrəni tap. Rəqəmlər təkrarlana bilər.";
  return (
    <section
      className={`solo-page trio-page ${game === "mines" ? "mine-arcade" : ""} ${reduceMotion ? "trio-still" : ""}`}
    >
      {game === "mines" ? (
        <header className="puzzle-toolbar">
          <Link
            href="/oyna/mines/secim"
            className="puzzle-icon"
            aria-label={t("Rejim seçimi")}
          >
            <ArrowLeft size={21} />
          </Link>
          <div className="puzzle-readout">
            <h1>{t(names[game])}</h1>
            <strong>{t(levels[state?.difficulty ?? difficulty])}</strong>
          </div>
          <div className="puzzle-readout">
            <span>{t("Açılan")}</span>
            <strong>{state?.opened.length ?? 0}</strong>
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
      ) : (
        <h1>{t(names[game])}</h1>
      )}
      <GameVictory message={state?.outcome === "won" && t("Qalib gəldin!")} />

      {game !== "mines" && <p>{t(instructions)}</p>}
      {game === "code-breaker" && (
        <p>
          {t(
            "Dəqiq: rəqəm və yeri doğrudur. Yaxın: rəqəm doğrudur, yeri səhvdir.",
          )}
        </p>
      )}

      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>
            {t("Tam düzgün həll: 100 xal")} ·{" "}
            {offer.rule.kind === "puzzle_complete" &&
              t(levels[offer.rule.difficulty])}
          </p>
          <small>{t("TEST kodları real hədiyyə deyil.")}</small>
        </div>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {!ready && <p>{t("Gözlə…")}</p>}
      {state && (
        <>
          {game !== "mines" && (
            <div className="solo-stats">
              <strong>
                {t("Hesab")}: {state.score}
              </strong>
              <span>
                {t("Gediş")}: {state.moves} · {t(levels[state.difficulty])}
              </span>
            </div>
          )}
          {game !== "code-breaker" ? (
            <div
              key={boardRevision}
              className={`trio-board trio-${game}`}
              style={{
                gridTemplateColumns: `repeat(${state.size},minmax(0,1fr))`,
              }}
              role="group"
              aria-label={t(names[game])}
            >
              {state.cells.map((cell, i) => {
                const open = state.opened.includes(i),
                  flag = state.flags.includes(i),
                  question = state.questions?.includes(i),
                  ended = state.outcome !== "playing";
                if (game === "mines") {
                  const canChord =
                    open && mineChordTargets(state, i).length > 0;
                  return (
                    <MineCell
                      key={i}
                      disabled={
                        busy || uncertain || ended || (open && !canChord)
                      }
                      opened={open}
                      className={`${open || ended ? "trio-open" : "trio-covered"} mine-number-${cell > 0 ? cell : 0}`}
                      mode={mineMode}
                      label={`${t("Xana {0}", [i + 1])}: ${flag && !ended ? t("Bayraq") : question && !ended ? "?" : cell === -2 ? t("Naməlum") : cell === -1 ? t("Mina") : cell}${canChord && !ended ? ` · ${t("Qonşu xanaları aç")}` : ""}`}
                      onMove={(kind) => move({ kind, index: i })}
                    >
                      {flag && !ended ? (
                        <span className="mine-flag" aria-hidden="true">
                          <i className="mine-flag-banner" />
                          <i className="mine-flag-stand" />
                        </span>
                      ) : question && !ended ? (
                        "?"
                      ) : cell === -1 ? (
                        "✹"
                      ) : cell > 0 ? (
                        cell
                      ) : (
                        ""
                      )}
                    </MineCell>
                  );
                }
                return (
                  <button
                    key={i}
                    disabled={busy || uncertain || ended}
                    className={cell ? "trio-lit" : "trio-off"}
                    aria-label={`${t("Xana {0}", [i + 1])}: ${t(cell ? "Yanır" : "Sönüb")}`}
                    aria-pressed={!!cell}
                    onClick={() => move({ kind: "toggle", index: i })}
                    style={{
                      transitionTimingFunction: `steps(${Math.max(1, Math.round(preferences.fps * 0.25))})`,
                    }}
                  >
                    {cell ? "☀" : "·"}
                  </button>
                );
              })}
            </div>
          ) : (
            <>
              <p>{t("Cəhd: {0}/{1}", [state.guesses.length, state.limit])}</p>
              <div className="trio-digits">
                {Array.from({ length: state.size }, (_, i) => (
                  <label key={i}>
                    {t("Rəqəm {0}", [i + 1])}
                    <select
                      disabled={
                        busy || uncertain || state.outcome !== "playing"
                      }
                      value={digits[i] ?? 0}
                      onChange={(e) =>
                        setDigits((old) =>
                          Array.from({ length: state.size }, (_, j) =>
                            i === j ? Number(e.target.value) : (old[j] ?? 0),
                          ),
                        )
                      }
                    >
                      {[0, 1, 2, 3, 4, 5].map((n) => (
                        <option value={n} key={n}>
                          {n}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
              </div>
              <button
                className="button button-primary"
                disabled={busy || uncertain || state.outcome !== "playing"}
                onClick={() => move({ kind: "guess", digits })}
              >
                {t("Yoxla")}
              </button>
              <ol className="trio-guesses" aria-label={t("Cəhdlər")}>
                {state.guesses.map((g, i) => (
                  <li key={i}>
                    <strong>{g.digits.join(" ")}</strong>
                    <span>
                      {t("Dəqiq: {0} · Yaxın: {1}", [g.exact, g.near])}
                    </span>
                  </li>
                ))}
              </ol>
              {state.code && (
                <p>
                  {t("Şifrə")}: {state.code.join(" ")}
                </p>
              )}
            </>
          )}
          {game === "mines" && (
            <div className="mine-tools">
              <span
                className="mine-count"
                aria-label={t("Minalar: {0} · Bayraqlar: {1}", [
                  state.limit,
                  state.flags.length,
                ])}
              >
                <Bomb size={21} aria-hidden="true" />
                {state.limit - state.flags.length}
              </span>
              <div
                className="mine-mode"
                role="group"
                aria-label={t("Oyun rejimi")}
              >
                <button
                  type="button"
                  aria-label={t("Xananı aç")}
                  aria-pressed={mineMode === "reveal"}
                  onClick={() => setMineMode("reveal")}
                >
                  <Shovel size={22} />
                </button>
                <button
                  type="button"
                  aria-label={t("Bayraq")}
                  aria-pressed={mineMode === "flag"}
                  onClick={() => setMineMode("flag")}
                >
                  <Flag size={22} />
                </button>
              </div>
            </div>
          )}
          {state.outcome !== "playing" && (
            <p role="status">
              {t(
                view?.award
                  ? "Təbriklər, mükafat qazandınız!"
                  : state.outcome === "won"
                    ? "Qalib gəldin!"
                    : "Bu dəfə alınmadı.",
              )}{" "}
              {view?.award?.code}
            </p>
          )}
        </>
      )}
      {game === "mines" && state && (
        <p className="puzzle-note">
          {t(
            "Bayraq üçün basılı saxla və ya sağ kliklə. Sual işarəsi üçün iki dəfə toxun.",
          )}
        </p>
      )}
      {(game !== "mines" || !state) && (
        <button
          className="button button-light"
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
