"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Timer } from "lucide-react";
import type { CampaignData } from "@/lib/campaigns";
import { playFetch } from "@/lib/play-routing";
import type { DuelView } from "@/lib/reward-duel";
import { browserRequestId } from "@/lib/rewards";
import { stopTenSeconds, tenSecondsHundredths, tenSecondsRule, type TenSecondsBoard } from "@/lib/games/ten-seconds";
import { GameVictory } from "./game-victory";
import { PlayLink } from "./play-link";
import { usePreferences } from "./preferences";
import "./ten-seconds.css";

const endpoint = "/api/reward-games/ten-seconds";

export function TenSeconds({ reward = false }: { reward?: boolean }) {
  const { t, preferences } = usePreferences();
  const [round, setRound] = useState<TenSecondsBoard | null>(null);
  const [offer, setOffer] = useState<CampaignData | null>(null);
  const [session, setSession] = useState<DuelView | null>(null);
  const [now, setNow] = useState(0);
  const [busy, setBusy] = useState(reward);
  const [error, setError] = useState("");
  const pending = useRef(false);
  const stopId = useRef<string | null>(null);

  useEffect(() => {
    if (!reward) return;
    const controller = new AbortController();
    playFetch(endpoint, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const result = await response.json();
        if (!response.ok) throw Error(result.error);
        setOffer(result.offer);
        if (result.session?.timer?.outcome !== "playing" && result.session?.timer) {
          setSession(result.session);
          setRound(result.session.timer);
        }
      })
      .catch((issue: Error) => { if (!controller.signal.aborted) setError(issue.message); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [reward]);

  useEffect(() => {
    if (!round || round.outcome !== "playing" || busy) return;
    let frame: number;
    let drawn = -Infinity;
    const tick = (time: number) => {
      if (time - drawn >= 1000 / preferences.fps - 1) {
        setNow(time);
        drawn = time;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [round, busy, preferences.fps]);

  async function send(input: Record<string, unknown>) {
    const sent = performance.now();
    const response = await playFetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    const data = result as DuelView;
    if (!data.timer) throw Error("Xəta baş verdi");
    const received = performance.now();
    const startsAt = (sent + received) / 2 + data.timer.startsAt - data.timer.serverNow;
    setNow(received);
    setRound({ ...data.timer, startsAt });
    setSession(data);
  }

  async function action() {
    if (busy || pending.current) return;
    const pressed = performance.now();
    const running = round?.outcome === "playing";
    if (running && pressed < round.startsAt) return;
    setError("");
    setNow(pressed);
    if (!reward) {
      setRound(running ? stopTenSeconds(round, pressed) : { startsAt: pressed + 900, elapsed: null, outcome: "playing" });
      return;
    }
    pending.current = true;
    setBusy(true);
    try {
      if (running && session) {
        stopId.current ??= browserRequestId();
        await send({ action: "stop", request_id: stopId.current, session_id: session.id, version: session.version });
      } else {
        stopId.current = null;
        await send({ action: "start", request_id: browserRequestId(), restart: true });
      }
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Xəta baş verdi");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const running = round?.outcome === "playing";
  const waiting = running && now < round.startsAt;
  const won = round?.outcome === "won";
  const elapsed = round?.elapsed ?? (running ? Math.max(0, now - round.startsAt) : 0);
  const digits = (tenSecondsHundredths(elapsed) / 100).toFixed(2);
  const seconds = preferences.locale === "en" ? digits : digits.replace(".", ",");
  return (
    <section className="ten-seconds-page">
      <PlayLink className="back-link" href="/oyna/ten-seconds/secim"><ArrowLeft size={17} /> {t("Rejim seçimi")}</PlayLink>
      <h1>{t("10 saniyə")}</h1>
      <p>{t(tenSecondsRule)}</p>
      {reward && offer && <div className="m-reward-notice"><strong>{offer.gift_name}</strong><small>{t("TEST kodları real hədiyyə deyil.")}</small></div>}
      {reward && !offer && !busy && !error && <p>{t("Hazırda bu oyun üçün kampaniya yoxdur.")}</p>}
      <div className="ten-seconds-panel" data-outcome={round?.outcome ?? "idle"}>
        <Timer size={36} aria-hidden="true" />
        <div className="ten-seconds-display">{seconds} <small>{t("san")}</small></div>
        <button type="button" className="button button-primary" onClick={action} disabled={busy || waiting || (reward && !offer && !running)}>
          {t(busy ? "Gözlə…" : waiting ? "Hazır ol" : running ? "Dayandır" : round ? "Yenidən" : "Başla")}
        </button>
        {round && !running && <p role="status">{won ? t("10 saniyə hədəfinə çatdın!") : t("Hədəfə çatmadın. Yenidən sına.")}</p>}
        {session?.award && <PlayLink href="/kabinet">{t("Mükafatlarım")} · {session.award.code}</PlayLink>}
        {won && reward && session?.reward_status === "limit" && <p>{t("Kupon limiti dolub.")}</p>}
      </div>
      {error && <p role="alert">{t(error)}</p>}
      <GameVictory message={won && (!reward || !!session?.award) && t(session?.award ? "Təbriklər, mükafat qazandınız!" : "Qalib gəldin!")} />
    </section>
  );
}
