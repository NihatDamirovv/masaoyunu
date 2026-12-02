"use client";

import { PlayLink as Link } from "./play-link";
import { flushSync } from "react-dom";
import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  CircleAlert,
  Hand,
  Hourglass,
  RotateCcw,
  Timer,
  Trophy,
  Zap,
} from "lucide-react";
import { gameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import { usePreferences } from "./preferences";
import "./reaction-test.css";

const attempts = 5;
const recordKey = "masaoyunu:reaction-best:v1";
type Phase =
  "idle" | "waiting" | "ready" | "early" | "between" | "finished" | "paused";
type Run = { phase: Phase; times: number[] };
const prompts = {
  idle: { title: "Başlamaq üçün toxun", Icon: Hand },
  waiting: { title: "Yaşıl siqnalı gözlə", Icon: Hourglass },
  ready: { title: "İndi toxun!", Icon: Zap },
  early: { title: "Tez toxundun!", Icon: CircleAlert },
  between: { title: "Növbəti cəhd üçün toxun", Icon: Hand },
  finished: { title: "Yenidən başla", Icon: RotateCcw },
  paused: { title: "Davam etmək üçün toxun", Icon: Hand },
};

function loadRecord() {
  try {
    const raw = localStorage.getItem(recordKey);
    const record = raw === null ? NaN : Number(raw);
    return Number.isSafeInteger(record) && record >= 0 ? record : null;
  } catch {
    return null;
  }
}

export function ReactionTest() {
  const { t, preferences, reduceMotion } = usePreferences();
  const [run, setRun] = useState<Run>({ phase: "idle", times: [] });
  const [record, setRecord] = useState<number | null>(null);
  const current = useRef(run);
  const timeout = useRef<number | undefined>(undefined);
  const frame = useRef<number | undefined>(undefined);
  const readyAt = useRef<number>(0);

  function update(next: Run) {
    current.current = next;
    setRun(next);
  }
  useEffect(() => setRecord(loadRecord()), []);
  useEffect(() => {
    function pause() {
      const active = current.current;
      if (
        document.hidden &&
        (active.phase === "waiting" || active.phase === "ready")
      ) {
        cancelSignal();
        update({ ...active, phase: "paused" });
      }
    }
    document.addEventListener("visibilitychange", pause);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      cancelSignal();
    };
  }, []);

  function cancelSignal() {
    window.clearTimeout(timeout.current);
    if (frame.current !== undefined) window.cancelAnimationFrame(frame.current);
    timeout.current = undefined;
    frame.current = undefined;
  }

  function waitForSignal(times: number[]) {
    update({ phase: "waiting", times });
    timeout.current = window.setTimeout(
      () => {
        timeout.current = undefined;
        frame.current = window.requestAnimationFrame(() => {
          frame.current = undefined;
          if (document.hidden) {
            update({ phase: "paused", times });
            return;
          }
          // Put the visual cue on this frame before starting the clock.
          flushSync(() => update({ phase: "ready", times }));
          readyAt.current = performance.now();
        });
      },
      1500 + Math.random() * 2500,
    );
  }

  function respond(eventTime: number) {
    const active = current.current;
    if (document.hidden) return;
    const timestamp =
      eventTime > performance.timeOrigin
        ? eventTime - performance.timeOrigin
        : eventTime || performance.now();
    if (
      active.phase === "waiting" ||
      (active.phase === "ready" && timestamp < readyAt.current)
    ) {
      cancelSignal();
      update({ ...active, phase: "early" });
      gameSound("reaction", "miss", preferences.volume);
      vibrateGame(preferences.vibration, "tap");
      return;
    }
    if (active.phase === "ready") {
      const time = Math.round(timestamp - readyAt.current);
      const times = [...active.times, time];
      const finished = times.length === attempts;
      const saved = loadRecord() ?? record;
      if (saved === null || time < saved) {
        setRecord(time);
        try {
          localStorage.setItem(recordKey, String(time));
        } catch {}
      } else if (saved !== record) {
        setRecord(saved);
      }
      update({ phase: finished ? "finished" : "between", times });
      gameSound("reaction", finished ? "win" : "move", preferences.volume);
      vibrateGame(preferences.vibration, finished ? "win" : "tap");
      return;
    }
    waitForSignal(active.phase === "finished" ? [] : active.times);
  }

  const { phase, times } = run;
  const last = times.at(-1);
  const average = times.length
    ? Math.round(times.reduce((total, time) => total + time, 0) / times.length)
    : null;
  const { title, Icon } = prompts[phase];
  const millis = (time: number | null) =>
    time === null ? "—" : t("{0} ms", [time]);

  return (
    <section
      className="reaction-page"
      data-reduce-motion={reduceMotion || undefined}
    >
      <header className="reaction-header">
        <Link
          href="/oyna/reaction/secim"
          className="m-icon"
          aria-label={t("Rejim seçimi")}
        >
          <ArrowLeft size={20} aria-hidden="true" />
        </Link>
        <h1>{t("Reaksiya testi")}</h1>
        <button
          type="button"
          className="m-icon"
          aria-label={t("Yenidən")}
          onClick={() => {
            cancelSignal();
            update({ phase: "idle", times: [] });
          }}
        >
          <RotateCcw size={19} aria-hidden="true" />
        </button>
      </header>
      <div className="reaction-scores">
        <div>
          <span>
            <Timer size={16} aria-hidden="true" /> {t("Orta vaxt")}
          </span>
          <strong>{millis(average)}</strong>
        </div>
        <div>
          <span>
            <Trophy size={16} aria-hidden="true" /> {t("Şəxsi rekord")}
          </span>
          <strong>{millis(record)}</strong>
        </div>
      </div>
      <button
        className="reaction-surface"
        data-phase={phase}
        type="button"
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          respond(event.timeStamp);
        }}
        onKeyDown={(event) => {
          if (event.key !== " " && event.key !== "Enter") return;
          event.preventDefault();
          if (!event.repeat) respond(event.timeStamp);
        }}
        onClick={(event) => {
          if (event.detail === 0) respond(event.timeStamp);
        }}
      >
        <span className="reaction-inner" aria-live="polite" aria-atomic="true">
          <Icon size={42} aria-hidden="true" />
          {(phase === "between" || phase === "finished") &&
          last !== undefined ? (
            <>
              <strong>{millis(phase === "finished" ? average : last)}</strong>
              <small>{t(title)}</small>
            </>
          ) : (
            <>
              <strong>{t(title)}</strong>
              {phase === "early" && (
                <small>{t("Təkrar yoxlamaq üçün toxun.")}</small>
              )}
            </>
          )}
        </span>
      </button>
      <div className="reaction-summary">
        <h2>{t("Cəhdlər")}</h2>
        <ol className="reaction-attempts" aria-label={t("Cəhdlər")}>
          {Array.from({ length: attempts }, (_, i) => (
            <li
              key={i}
              data-done={times[i] !== undefined || undefined}
              aria-label={`${t("Cəhd {0}", [i + 1])} · ${millis(times[i] ?? null)}`}
            >
              {times[i] === undefined ? "—" : millis(times[i])}
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
