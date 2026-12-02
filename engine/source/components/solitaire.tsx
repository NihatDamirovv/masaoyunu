"use client";
import { playFetch } from "@/lib/play-routing";
import { GameVictory } from "./game-victory";
import { selectedDifficulty } from "@/lib/selected-difficulty";
import { useEffect, useRef, useState } from "react";
import {
  newSolitaire,
  moveSolitaire,
  solitaireView,
  type SolitaireState,
} from "@/lib/games/solitaire";
import { usePreferences } from "./preferences";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
import { SolitaireBoard, type CardSource } from "./solitaire-board";
const levels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
export function Solitaire({ reward = false }: { reward?: boolean }) {
  const { t } = usePreferences();
  const [local, setLocal] = useState<SolitaireState | null>(null),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [difficulty, setDifficulty] =
      useState<SolitaireState["difficulty"]>("easy"),
    [selected, setSelected] = useState<CardSource | null>(null),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const lock = useRef(false),
    alive = useRef(true),
    startId = useRef<string | null>(null);
  const state = reward ? view?.solitaire : local ? solitaireView(local) : null;
  async function request(input?: Record<string, unknown>) {
    const r = await playFetch("/api/reward-games/solitaire", {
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
      setLocal(
        (() => {
          const level = selectedDifficulty(window.masaGameSearch);
          setDifficulty(level);
          return newSolitaire(level);
        })(),
      );
      setReady(true);
    }
    return () => {
      alive.current = false;
    };
  }, [reward]);
  async function act(input: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const d = await request(input);
      if (alive.current) {
        adopt(d);
        setSelected(null);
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
      const next = moveSolitaire(local, input);
      if (next) {
        setLocal(next);
        setError("");
        setSelected(null);
      } else setError(t("Gediş düzgün deyil."));
    }
  }
  function start() {
    if (reward) {
      startId.current ??= browserRequestId();
      void act({ action: "start", request_id: startId.current, restart: true });
    } else setLocal(newSolitaire(difficulty));
    setSelected(null);
    setError("");
  }
  return (
    <section className="solo-page sol-page">
      <h1>Solitaire</h1>
      <GameVictory message={state?.outcome === "won" && t("Qalib gəldin!")} />

      <p>
        {t(
          "Kartları növbəli rənglə azalan sırada düz. Dörd yığını A-dan K-ya qədər tamamla.",
        )}
      </p>
      <p>
        {t(
          "Asan: 1 kart. Orta: 3 kart. Çətin: 3 kart və ən çox 3 dövrə. Hər paylama həll olunmaya bilər.",
        )}
      </p>

      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>{t("Tam düzgün həll: 100 xal")}</p>
          <small>{t("TEST kodları real hədiyyə deyil.")}</small>
        </div>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {!ready && <p>{t("Gözlə…")}</p>}
      {state && (
        <>
          <div className="solo-stats">
            <strong>
              {t("Yığılan kartlar")}: {state.foundations.flat().length}/52
            </strong>
            <span>
              {t("Gediş")}: {state.moves} · {t(levels[state.difficulty])}
            </span>
          </div>
          <SolitaireBoard
            state={state}
            locked={busy || uncertain || state.outcome !== "playing"}
            selected={selected}
            select={setSelected}
            move={move}
          />
          {selected && (
            <p role="status">
              {t("Hədəf yığınını və ya sütununu seç.")}{" "}
              <button
                className="button button-light"
                onClick={() => setSelected(null)}
              >
                {t("Seçimi ləğv et")}
              </button>
            </p>
          )}
          {state.outcome === "won" && (
            <p role="status">
              {t(
                view?.award
                  ? "Təbriklər, mükafat qazandınız!"
                  : "Qalib gəldin!",
              )}{" "}
              {view?.award?.code}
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
          disabled={busy}
          onClick={() =>
            request()
              .then((d) => {
                adopt(d.session);
                setOffer(d.offer);
                setUncertain(false);
                setSelected(null);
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
