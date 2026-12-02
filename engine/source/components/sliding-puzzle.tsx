"use client";
import { playFetch } from "@/lib/play-routing";
import { GameVictory } from "./game-victory";
import "./sliding-photo.css";
import { useSlideDrag } from "./use-slide-drag";
import { vibrateGame } from "@/lib/game-vibration";
import { gameSound } from "@/lib/game-sound";
import { selectedDifficulty } from "@/lib/selected-difficulty";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  newSlide,
  moveSlide,
  slideNeighbors,
  slidePhotos,
  type SlideState,
  type SlideDifficulty,
} from "@/lib/games/sliding";
import { usePreferences } from "./preferences";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { RewardWallet } from "./reward-wallet";
const labels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
export function SlidingPuzzle({ reward = false }: { reward?: boolean }) {
  const { t, reduceMotion, preferences } = usePreferences();
  const [local, setLocal] = useState<SlideState | null>(null),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [difficulty, setDifficulty] = useState<SlideDifficulty>("easy"),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [uncertain, setUncertain] = useState(false),
    [error, setError] = useState("");
  const [pendingTile, setPendingTile] = useState<{
    tile: number;
    destination: number;
  } | null>(null);
  const lock = useRef(false),
    startId = useRef<string | null>(null),
    moveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const state = reward ? view?.sliding : local;
  async function request(input?: unknown) {
    const r = await playFetch("/api/reward-games/sliding-puzzle", {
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
          return newSlide(level);
        })(),
      );
      setReady(true);
    }
    return () => {
      alive = false;
      if (moveTimer.current) clearTimeout(moveTimer.current);
    };
  }, [reward]);
  async function act(input: Record<string, unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const updated = await request(input);
      adopt(updated);
      if (input.action === "move" && updated?.sliding?.outcome === "playing") {
        gameSound("sliding-puzzle", "move", preferences.volume);
        vibrateGame(preferences.vibration, "piece");
      }
      if (!reduceMotion)
        await new Promise((resolve) => setTimeout(resolve, 240));
      setUncertain(false);
      if (input.action === "start") startId.current = null;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Xəta baş verdi");
      setUncertain(true);
    } finally {
      setBusy(false);
      setPendingTile(null);
      lock.current = false;
    }
  }
  function move(index: number) {
    if (
      !state ||
      busy ||
      lock.current ||
      uncertain ||
      state.outcome !== "playing" ||
      !slideNeighbors(state.tiles.indexOf(0), state.size).includes(index)
    )
      return;
    if (reward && view) {
      setPendingTile({
        tile: state.tiles[index],
        destination: state.tiles.indexOf(0),
      });
      act({
        action: "move",
        session_id: view.id,
        version: view.version,
        request_id: browserRequestId(),
        index,
      });
    } else if (local) {
      const next = moveSlide(local, index);
      if (next) {
        gameSound("sliding-puzzle", "move", preferences.volume);
        if (next.outcome === "playing") vibrateGame(preferences.vibration, "piece");
        setLocal(next);
        if (!reduceMotion) {
          lock.current = true;
          setBusy(true);
          moveTimer.current = setTimeout(() => {
            moveTimer.current = null;
            lock.current = false;
            setBusy(false);
          }, 190);
        }
      }
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        !state ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        ["INPUT", "SELECT", "TEXTAREA"].includes(
          (e.target as HTMLElement)?.tagName,
        ) ||
        document.querySelector('dialog[open], [role="dialog"]')
      )
        return;
      const offsets: Record<string, number> = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -state.size,
        ArrowDown: state.size,
      };
      if (offsets[e.key] !== undefined) {
        e.preventDefault();
        const index = state.tiles.indexOf(0) + offsets[e.key];
        if (slideNeighbors(state.tiles.indexOf(0), state.size).includes(index))
          move(index);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [state, busy, uncertain]);
  function start() {
    if (reward) {
      startId.current ??= browserRequestId();
      act({ action: "start", request_id: startId.current, restart: true });
    } else {
      const next = newSlide(difficulty);
      if (next.photo === (state?.photo ?? 0))
        next.photo = ((next.photo ?? 0) + 1) % slidePhotos.length;
      setLocal(next);
    }
  }
  const adjacent = state
    ? slideNeighbors(state.tiles.indexOf(0), state.size)
    : [];
  const empty = state?.tiles.indexOf(0) ?? -1;
  const size = state?.size ?? 3;
  const photo = slidePhotos[state?.photo ?? 0] ?? slidePhotos[0];
  const { drag, gestures } = useSlideDrag(empty, size, move);
  const tileImage = (tile: number) => ({
    backgroundImage: `url("${photo}")`,
    backgroundSize: `${size * 100}% ${size * 100}%`,
    backgroundPosition: `${(((tile - 1) % size) * 100) / (size - 1)}% ${(Math.floor((tile - 1) / size) * 100) / (size - 1)}%`,
  });
  return (
    <section
      className={`solo-page slide-puzzle-page ${reduceMotion ? "slide-puzzle-still" : ""}`}
    >
      <h1>{t("Sürüşdürmə pazlı")}</h1>
      <GameVictory message={state?.outcome === "won" && t("Qalib gəldin!")} />

      <p>
        {t(
          "Şəkli tamamlamaq üçün qonşu parçanı boş xanaya sürüşdür.",
        )}
      </p>

      {offer && (
        <div className="m-reward-notice">
          <strong>{offer.gift_name}</strong>
          <p>
            {t("Tam düzgün həll: 100 xal")} ·{" "}
            {offer.rule.kind === "slide_complete" &&
              t(labels[offer.rule.difficulty])}
          </p>
          <small>{t("TEST kodları real hədiyyə deyil.")}</small>
        </div>
      )}
      {error && <p role="alert">{t(error)}</p>}
      {!ready && <p>{t("Gözlə…")}</p>}
      {state && (
        <>
          <div className="slide-photo-meta">
            <div className="slide-photo-stats">
              <strong>
                {t("Gedişlər")} <span>{state.moves}</span>
              </strong>
              <span>
                {t(labels[state.difficulty])} · {size}×{size}
              </span>
              {reward && (
                <span>
                  {t("Hesab")}: {state.score}
                </span>
              )}
            </div>
            <figure>
              <img src={photo} alt={t("Tam şəkil")} width={112} height={112} />
              <figcaption>{t("Tam şəkil")}</figcaption>
            </figure>
          </div>
          <div
            className={`slide-puzzle-board ${state.outcome === "won" ? "slide-photo-solved" : ""}`}
            role="group"
            aria-label={t("Sürüşdürmə pazlı")}
            aria-busy={busy}
            style={{ "--slide-size": size } as CSSProperties}
          >
            <span
              className="slide-drop-slot"
              style={{
                transform: `translate(${(empty % size) * 100}%,${Math.floor(empty / size) * 100}%)`,
                ...(state.outcome === "won" ? tileImage(size * size) : {}),
              }}
              aria-hidden="true"
            />
            {Array.from(
              { length: state.size * state.size - 1 },
              (_, i) => i + 1,
            ).map((tile) => {
              const index = state.tiles.indexOf(tile);
              const moving = drag?.from === index ? drag : null;
              const position =
                pendingTile?.tile === tile ? pendingTile.destination : index;
              return (
                <button
                  key={tile}
                  aria-label={t("Şəkil parçası {0}", [tile])}
                  disabled={
                    busy ||
                    uncertain ||
                    state.outcome !== "playing" ||
                    !adjacent.includes(index)
                  }
                  className={moving ? "slide-photo-dragging" : ""}
                  data-slide-cell={index}
                  style={{
                    ...tileImage(tile),
                    transform: `translate(${((position % size) + (moving?.x ?? 0)) * 100}%,${(Math.floor(position / size) + (moving?.y ?? 0)) * 100}%)`,
                  }}
                  {...gestures(index)}
                />
              );
            })}
          </div>
          <p className="m-caption">
            {t("Ox düymələri boş xananı hərəkət etdirir.")}
          </p>
          {state.outcome === "won" && (
            <p role="status">
              {t(
                view?.award
                  ? "Təbriklər, mükafat qazandınız!"
                  : "Pazl həll edildi!",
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
