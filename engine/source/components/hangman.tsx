"use client";
import { playFetch } from "@/lib/play-routing";
import { selectedDifficulty } from "@/lib/selected-difficulty";
import { useEffect, useRef, useState } from "react";
import {
  alphabets,
  newHang,
  guessHang,
  nextHang,
  hangView,
  type HangState,
  type WordLanguage,
  type WordDifficulty,
} from "@/lib/games/hangman";
import { usePreferences } from "./preferences";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
import { isLocale } from "@/lib/i18n";
import { PlayLink as Link } from "./play-link";
import { GameVictory } from "./game-victory";
const labels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
export function Hangman({ reward = false }: { reward?: boolean }) {
  const { t, preferences, reduceMotion } = usePreferences();
  const [local, setLocal] = useState<HangState | null>(null),
    [language, setLanguage] = useState<WordLanguage>(preferences.locale),
    [difficulty, setDifficulty] = useState<WordDifficulty>("easy"),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    startId = useRef<string | null>(null);
  const state = reward ? view?.hang : local ? hangView(local) : null;
  async function request(input?: unknown) {
    const r = await playFetch("/api/reward-games/hangman", {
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
          const query = window.masaGameSearch;
          const level = selectedDifficulty(query);
          const requested = new URLSearchParams(query).get("language");
          const chosen = isLocale(requested) ? requested : preferences.locale;
          setLanguage(chosen);
          setDifficulty(level);
          return newHang(chosen, level);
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
  function guess(letter: string) {
    if (
      !state ||
      busy ||
      uncertain ||
      state.round !== "playing" ||
      state.outcome !== "playing"
    )
      return;
    if (reward) {
      if (view)
        act({
          action: "move",
          session_id: view.id,
          version: view.version,
          request_id: browserRequestId(),
          letter,
        });
    } else if (local) {
      const next = guessHang(local, letter);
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
        )
      )
        return;
      const letter = e.key
        .normalize("NFC")
        .toLocaleUpperCase(state?.language || language);
      if (
        [...letter].length === 1 &&
        alphabets[state?.language || language].includes(letter) &&
        !state?.guessed.includes(letter)
      ) {
        e.preventDefault();
        guess(letter);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [state, busy, uncertain]);
  function start() {
    if (reward) {
      startId.current ??= browserRequestId();
      act({ action: "start", request_id: startId.current, restart: true });
    } else setLocal(newHang(language, difficulty));
  }
  const progress = state?.round === "lost" ? 6 : (state?.mistakes ?? 0);
  const lostAt = state?.round === "lost" ? (state?.mistakes ?? 6) : 6;
  const partDelay = (step: number) =>
    ({
      "--hang-delay": `${Math.max(0, step - lostAt) * 160}ms`,
    }) as React.CSSProperties;
  return (
    <section
      className={`solo-page hang-page ${reduceMotion ? "hang-still" : ""}`}
    >
      <h1>{t("Adam Asmaca")}</h1>
      <GameVictory message={state?.round === "won" && t("Qalib gəldin!")} />
      <p>{t("Hərflərə toxunaraq gizli sözü tap.")}</p>
      <p>
        {t(
          "Hər tapılan söz 100 xal verir. Səhv limiti: asan 6, orta 5, çətin 4.",
        )}
      </p>
      {!reward && (
        <Link className="button button-light" href="/oyna/hangman/secim">
          {t("Rejim seçimi")}
        </Link>
      )}
      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>
            {offer.rule.kind === "hangman_score" &&
              `${t("{0} oyun xalı topla", [offer.rule.value])} · ${t(labels[offer.rule.difficulty])} · ${offer.rule.language.toUpperCase()}`}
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
              {t("Səhvlər")}: {state.mistakes}/{state.maxMistakes} ·{" "}
              {state.language.toUpperCase()}
            </span>
          </div>
          <svg
            className="hang-drawing"
            viewBox="0 0 200 175"
            aria-hidden="true"
          >
            <path d="M20 160H125M55 160V12H135V32" />
            {progress > 0 && (
              <circle
                className="hang-part"
                style={partDelay(1)}
                cx="135"
                cy="49"
                r="17"
              />
            )}
            {progress > 1 && (
              <path
                className="hang-part"
                style={partDelay(2)}
                d="M135 66V110"
              />
            )}
            {progress > 2 && (
              <path
                className="hang-part"
                style={partDelay(3)}
                d="M135 78L109 96"
              />
            )}
            {progress > 3 && (
              <path
                className="hang-part"
                style={partDelay(4)}
                d="M135 78L161 96"
              />
            )}
            {progress > 4 && (
              <path
                className="hang-part"
                style={partDelay(5)}
                d="M135 110L112 142"
              />
            )}
            {progress > 5 && (
              <path
                className="hang-part"
                style={partDelay(6)}
                d="M135 110L158 142"
              />
            )}
          </svg>
          <div
            className="hang-word"
            role="status"
            aria-label={state.mask.join(" ")}
          >
            {state.mask.map((c, i) => (
              <span
                key={`${i}-${c}`}
                className={c !== "_" ? "hang-letter" : ""}
              >
                {c}
              </span>
            ))}
          </div>
          <div className="hang-keyboard">
            {[...alphabets[state.language]].map((c) => (
              <button
                key={c}
                disabled={
                  busy ||
                  uncertain ||
                  state.round !== "playing" ||
                  state.outcome !== "playing" ||
                  state.guessed.includes(c)
                }
                className={
                  state.guessed.includes(c)
                    ? state.mask.includes(c)
                      ? "hang-hit"
                      : "hang-miss"
                    : ""
                }
                onClick={() => guess(c)}
              >
                {c}
              </button>
            ))}
          </div>
          {state.round !== "playing" && (
            <p role="status">
              {t(state.round === "won" ? "Sözü tapdın!" : "Bu dəfə alınmadı.")}{" "}
              {state.word}
            </p>
          )}
          {state.round === "won" && state.outcome === "playing" && (
            <button
              className="button button-primary"
              disabled={busy || uncertain}
              onClick={() => {
                if (reward && view)
                  act({
                    action: "move",
                    next: true,
                    session_id: view.id,
                    version: view.version,
                    request_id: browserRequestId(),
                  });
                else if (local) setLocal(nextHang(local));
              }}
            >
              {t("Növbəti söz")}
            </button>
          )}
          {view?.award && (
            <p>
              <strong>
                {t("Təbriklər, mükafat qazandınız!")} {view.award.code}
              </strong>
            </p>
          )}
        </>
      )}
      <button
        className="button button-light"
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
