"use client";
import { playFetch } from "@/lib/play-routing";
import { useEffect, useRef, useState } from "react";
import { browserRequestId } from "@/lib/rewards";
import type { DuelView } from "@/lib/reward-duel";
import type { CampaignData } from "@/lib/campaigns";
import { usePreferences } from "./preferences";
export type TableLevel = "easy" | "medium" | "hard";
export const tableLevels = { easy: "Asan", medium: "Orta", hard: "Çətin" };
class TableApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export function useTableSession<S, V>({
  game,
  field,
  reward,
  create,
  play,
  project,
}: {
  game: "okey-101" | "narde";
  field: "okey" | "narde";
  reward: boolean;
  create: (level: TableLevel, friend: boolean) => S;
  play: (s: S, input: Record<string, unknown>, friend: boolean) => S | null;
  project: (s: S) => V;
}) {
  const { reduceMotion } = usePreferences();
  const [local, setLocal] = useState<S | null>(null),
    [view, setView] = useState<DuelView | null>(null),
    [offer, setOffer] = useState<CampaignData | null>(null),
    [level, setLevel] = useState<TableLevel>("easy"),
    [friend, setFriend] = useState(false),
    [ready, setReady] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [uncertain, setUncertain] = useState(false);
  const mounted = useRef(false),
    lock = useRef(false),
    restartId = useRef<string | null>(null),
    epoch = useRef(0);
  async function request(input?: Record<string, unknown>) {
    const r = await playFetch(`/api/reward-games/${game}`, {
      method: input ? "POST" : "GET",
      cache: "no-store",
      headers: input ? { "Content-Type": "application/json" } : undefined,
      body: input ? JSON.stringify(input) : undefined,
    });
    const d = await r.json();
    if (!r.ok) throw new TableApiError(d.error, r.status);
    return d;
  }
  function adopt(v: DuelView | null) {
    setView(v);
    if (v?.award) window.dispatchEvent(new Event("masa:reward"));
  }
  useEffect(() => {
    mounted.current = true;
    const version = ++epoch.current;
    if (reward)
      request()
        .then((d) => {
          if (mounted.current && epoch.current === version) {
            adopt(d.session);
            setOffer(d.offer);
          }
        })
        .catch((e) => {
          if (mounted.current) setError(e.message);
        })
        .finally(() => {
          if (mounted.current) setReady(true);
        });
    else {
      const q = new URLSearchParams(window.masaGameSearch),
        d = q.get("difficulty"),
        l = d === "medium" || d === "hard" ? d : "easy",
        f = q.get("mode") === "local";
      setLevel(l);
      setFriend(f);
      setLocal(create(l, f));
      setReady(true);
    }
    return () => {
      mounted.current = false;
      epoch.current++;
    };
    // Engine functions are stable module exports; one session is mounted per game route.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, reward]);
  async function act(input: Record<string, unknown>) {
    if (lock.current || (uncertain && input.action !== "start")) return false;
    lock.current = true;
    setBusy(true);
    setError("");
    const version = epoch.current;
    try {
      if (reward) {
        const d = await request(input);
        if (!mounted.current || epoch.current !== version) return false;
        adopt(d);
        if (input.action === "start") restartId.current = null;
      } else if (local) {
        const next = play(local, input, friend);
        if (!next) {
          setError("Gediş düzgün deyil.");
          return false;
        }
        setLocal(next);
      }
      if (!reduceMotion && game !== "narde")
        await new Promise((r) => setTimeout(r, 450));
      if (mounted.current) setUncertain(false);
      return true;
    } catch (e) {
      if (mounted.current) {
        setError(e instanceof Error ? e.message : "Xəta baş verdi");
        if (reward)
          setUncertain(!(e instanceof TableApiError && e.status === 400));
      }
      return false;
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  function move(input: Record<string, unknown>) {
    return act(
      reward && view
        ? {
            ...input,
            action: "move",
            session_id: view.id,
            version: view.version,
            request_id: browserRequestId(),
          }
        : input,
    );
  }
  function reset(l = level, f = friend) {
    if (lock.current) return;
    setError("");
    setLevel(l);
    setFriend(f);
    if (reward) {
      restartId.current ??= browserRequestId();
      void act({
        action: "start",
        request_id: restartId.current,
        restart: true,
      });
    } else {
      setLocal(create(l, f));
      setUncertain(false);
    }
  }
  async function sync() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      const d = await request();
      if (mounted.current) {
        adopt(d.session);
        setOffer(d.offer);
        setUncertain(false);
        setError("");
      }
    } catch (e) {
      if (mounted.current)
        setError(e instanceof Error ? e.message : "Xəta baş verdi");
    } finally {
      lock.current = false;
      if (mounted.current) setBusy(false);
    }
  }
  const state = reward
    ? (view?.[field] as V | undefined)
    : local
      ? project(local)
      : undefined;
  return {
    state,
    view,
    offer,
    ready,
    busy,
    error,
    clearError: () => setError(""),
    uncertain,
    level,
    friend,
    move,
    reset,
    sync,
  };
}
