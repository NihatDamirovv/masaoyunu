"use client";
import { playFetch } from "@/lib/play-routing";
import { selectedDifficulty } from "@/lib/selected-difficulty";
import { useEffect, useRef, useState } from "react";
import {
  newNaval,
  moveNaval,
  navalView,
  type NavalState,
  type NavalDifficulty,
} from "@/lib/games/naval";
import { usePreferences } from "./preferences";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
import { NavalBoard } from "./naval-board";
const labels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
export function Naval({ reward = false }: { reward?: boolean }) {
  const { t, reduceMotion } = usePreferences();
  const [local, setLocal] = useState<NavalState | null>(null),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [difficulty, setDifficulty] = useState<NavalDifficulty>("easy"),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    startId = useRef<string | null>(null);
  const state = reward ? view?.naval : local ? navalView(local) : null;
  async function request(input?: unknown) {
    const r = await playFetch("/api/reward-games/naval", {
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
          return newNaval(level);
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
      if (!reduceMotion) await new Promise((r) => setTimeout(r, 350));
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
  function move(input: {
    index?: number;
    vertical?: boolean;
    auto?: boolean;
    length?: number;
  }) {
    if (!state || busy || lock.current || uncertain) return;
    if (reward && view)
      act({
        action: "move",
        session_id: view.id,
        version: view.version,
        request_id: browserRequestId(),
        ...input,
      });
    else if (local) {
      const next = moveNaval(local, input);
      if (next) {
        setLocal(next);
        if (!reduceMotion) {
          lock.current = true;
          setBusy(true);
          setTimeout(() => {
            lock.current = false;
            setBusy(false);
          }, 350);
        }
      }
    }
  }
  function start() {
    if (reward) {
      startId.current ??= browserRequestId();
      act({ action: "start", request_id: startId.current, restart: true });
    } else setLocal(newNaval(difficulty));
  }
  return (
    <section
      className={`solo-page naval-page sea-classic ${reduceMotion ? "naval-still" : ""}`}
    >
      <h1>{t("Dəniz döyüşü")}</h1>
      <p>
        {t(
          "Gəmiləri kənardan taxtaya sürüşdür. Sonra rəqibin dənizində xana seçib atəş aç.",
        )}
      </p>

      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>
            {t("Qələbə: 100 xal")} ·{" "}
            {offer.rule.kind === "naval_win" &&
              t(labels[offer.rule.difficulty])}
          </p>
          <small>{t("TEST kodları real hədiyyə deyil.")}</small>
        </div>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {!ready && <p>{t("Gözlə…")}</p>}
      {state && (
        <NavalBoard
          state={state}
          move={move}
          locked={busy || uncertain}
          award={view?.award?.code}
        />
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
