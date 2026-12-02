"use client";
import { playFetch } from "@/lib/play-routing";
import { GameVictory } from "./game-victory";
import { useEffect, useRef, useState } from "react";
import {
  newReversi,
  moveReversi,
  reversiMoves,
  type ReversiState,
} from "@/lib/games/reversi";
import { usePreferences } from "./preferences";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
const levels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
export function Reversi({ reward = false }: { reward?: boolean }) {
  const { t, reduceMotion, preferences } = usePreferences();
  const [local, setLocal] = useState<ReversiState | null>(null),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [difficulty, setDifficulty] = useState<ReversiState["difficulty"]>("easy"),
    [friend, setFriend] = useState(false),
    [shown, setShown] = useState<number[]>([]),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const alive = useRef(true),
    lock = useRef(false),
    startId = useRef<string | null>(null);
  const state = reward ? view?.reversi : local;
  async function request(input?: Record<string, unknown>) {
    const r = await playFetch("/api/reward-games/reversi", {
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
    if (v?.reversi) setShown(v.reversi.cells);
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
      const params = new URLSearchParams(window.masaGameSearch),
        d = params.get("difficulty"),
        level = d === "hard" || d === "medium" ? d : "easy",
        s = newReversi(level);
      setDifficulty(level);
      setFriend(params.get("mode") === "local");
      setLocal(s);
      setShown(s.cells);
      setReady(true);
    }
    return () => {
      alive.current = false;
    };
  }, [reward]);
  async function animate(s: ReversiState) {
    if (!reduceMotion)
      for (const frame of s.frames) {
        if (!alive.current) return;
        setShown(frame);
        await new Promise((r) => setTimeout(r, 300));
      }
    if (alive.current) setShown(s.cells);
  }
  async function act(input: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const d: DuelView = await request(input);
      if (!alive.current) return;
      if (input.action === "move") await animate(d.reversi!);
      if (alive.current) {
        adopt(d);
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
  async function move(index: number) {
    if (lock.current || uncertain || !state) return;
    if (reward && view) {
      void act({
        action: "move",
        session_id: view.id,
        version: view.version,
        request_id: browserRequestId(),
        index,
      });
      return;
    }
    if (local) {
      const next = moveReversi(local, index, !friend);
      if (next) {
        lock.current = true;
        setBusy(true);
        await animate(next);
        if (alive.current) {
          setLocal(next);
          setBusy(false);
        }
        lock.current = false;
      }
    }
  }
  function reset(level = difficulty) {
    if (lock.current) return;
    if (reward) {
      startId.current ??= browserRequestId();
      void act({ action: "start", request_id: startId.current, restart: true });
    } else {
      const s = newReversi(level);
      setLocal(s);
      setShown(s.cells);
    }
    setError("");
  }
  const legal =
    state?.outcome === "playing" ? reversiMoves(state.cells, state.turn) : [];
  return (
    <section className={`solo-page rv-page ${reduceMotion ? "rv-still" : ""}`}>
      <h1>Reversi</h1>
      <GameVictory
        message={
          !busy &&
          (state?.outcome === "won" || (friend && state?.outcome === "lost")) &&
          t(
            friend
              ? state?.outcome === "won"
                ? "Player 1 qalib gəldi!"
                : "Player 2 qalib gəldi!"
              : "Qalib gəldin!",
          )
        }
      />

      <p>
        {t(
          "Rəqib daşlarını iki tərəfdən əhatə et. Çevrilən daşlar sənin rənginə keçir.",
        )}
      </p>
      <p>
        {t(
          "Player 1 başlayır. Gediş yoxdursa növbə avtomatik ötürülür. Hər iki tərəf dayandıqda çox daşı olan qalibdir.",
        )}
      </p>

      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>
            {t("Qələbə: 100 xal")} ·{" "}
            {offer.rule.kind === "reversi_win" &&
              t(levels[offer.rule.difficulty])}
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
              {"Player 1"}: {state.cells.filter((v) => v === 1).length}
            </strong>
            <strong>
              {"Player 2"}: {state.cells.filter((v) => v === -1).length}
            </strong>
            <span>
              {t("Hesab")}: {state.score}
            </span>
          </div>
          <p role="status">
            {busy
              ? t("Gözlə…")
              : state.outcome === "playing"
                ? t(
                    state.turn === 1
                      ? "Player 1 növbədədir"
                      : "Player 2 növbədədir",
                  )
                : t(
                    view?.award
                      ? "Təbriklər, mükafat qazandınız!"
                      : state.outcome === "draw"
                        ? "Heç-heçə"
                        : state.outcome === "won"
                          ? friend
                            ? "Player 1 qalib gəldi!"
                            : "Qalib gəldin!"
                          : friend
                            ? "Player 2 qalib gəldi!"
                            : "Bu dəfə alınmadı.",
                  )}{" "}
            {view?.award?.code}
          </p>
          <div
            className="rv-board"
            role="group"
            aria-label={t("Reversi taxtası")}
            aria-busy={busy}
          >
            {shown.map((v, i) => (
              <button
                key={i}
                disabled={busy || uncertain || !legal.includes(i)}
                className={legal.includes(i) ? "rv-legal" : ""}
                aria-label={`${"abcdefgh"[i % 8]}${8 - Math.floor(i / 8)} · ${t(v === 1 ? "Mavi daş" : v === -1 ? "Qırmızı daş" : "Boş xana")}`}
                onClick={() => void move(i)}
              >
                {v ? (
                  <span
                    key={`${i}:${v}`}
                    className={`rv-disc ${v === 1 ? "rv-black" : "rv-white"}`}
                    style={{
                      animationTimingFunction: `steps(${Math.round(preferences.fps * 0.25)})`,
                    }}
                  />
                ) : legal.includes(i) ? (
                  <i aria-hidden="true" />
                ) : null}
              </button>
            ))}
          </div>
          {state.passed.length > 0 && (
            <p>{t("Gedişi olmayan tərəfin növbəsi avtomatik ötürüldü.")}</p>
          )}
        </>
      )}
      <button
        className="button button-light"
        disabled={!ready || busy || (reward && !offer)}
        onClick={() => reset()}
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
