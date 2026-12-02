"use client";
import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { Flag, Gauge, TriangleAlert, Waves } from "lucide-react";
import {
  advanceRace,
  newRace,
  raceCountdown,
  type Race,
  type RaceInput,
  type RoadImpact,
  raceLap,
  raceLaps,
  raceLength,
  racePlace,
} from "@/lib/games/coast-race";
import {
  raceFromRoom,
  raceOnlineDifficulty,
  type OnlineRace,
} from "@/lib/games/coast-online";
import {
  dropWaterSound,
  gameSound,
  startRaceEngine,
  unlockGameSound,
} from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import { usePreferences } from "./preferences";
import { GameVictory } from "./game-victory";
import { paintRace, raceViewport } from "./coast-race-scene";
import { createWebGLRace } from "./coast-race-webgl";
import "./new-games.css";

type RemoteRace = {
  state: OnlineRace;
  player: number;
  names: string[];
  connected: boolean;
  drive: (input: RaceInput) => void;
};

const impactText: Record<RoadImpact, string> = {
  oil: "Yağ ləkəsi · maşın sürüşür",
  puddle: "Gölməçə · təkərlər suya düşdü",
  sand: "Qum · sürət azalır",
  cones: "Konusa toxundun",
  crates: "Yeşiyə çırpıldın",
  barrier: "Baryerə çırpıldın",
  contact: "Maşınlar toxundu",
  wave: "Dalğa maşına çatdı",
};

export function CoastRace({
  difficulty,
  remote,
  onComplete,
}: {
  difficulty: string;
  onComplete?: (seconds: number) => void;
  remote?: RemoteRace;
}) {
  const remoteRef = useRef(remote);
  remoteRef.current = remote;
  const networked = !!remote;
  const level = networked ? raceOnlineDifficulty : difficulty;
  const { t, preferences } = usePreferences();
  const [localStatus, setStatus] = useState<
    "ready" | "countdown" | "racing" | "finished"
  >("ready");
  const countdownStart = useRef(0);
  const [seconds, setSeconds] = useState(raceCountdown);
  const countdown = remote ? Math.ceil(remote.state.remaining) : seconds;
  const finished =
    remote &&
    (remote.state.finished ||
      remote.state.drivers[remote.player].finish !== null);
  const status = remote
    ? finished
      ? "finished"
      : countdown > 0
        ? "countdown"
        : "racing"
    : localStatus;
  const [dash, setDash] = useState({
    elapsed: 0,
    lap: 1,
    place: racePlace(newRace()),
    speed: 0,
    waveNearby: false,
    impact: null as RoadImpact | null,
  });
  const race = useRef(newRace());
  const viewport = useRef<HTMLCanvasElement>(null);
  const renderer = useRef<ReturnType<typeof createWebGLRace>>(null);
  const frameView = useRef<Race | null>(null);
  const [renderIn3D, setRenderIn3D] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const prefs = useRef(preferences);
  prefs.current = preferences;

  const keys = useRef(new Set<string>());
  const pedals = useRef<{ gas: number | null; brake: number | null }>({
    gas: null,
    brake: null,
  });
  const [pressed, setPressed] = useState({ gas: false, brake: false });
  const wheelDrag = useRef<{ pointer: number; previous: number } | null>(null);
  const steering = useRef(0);
  const [wheelAngle, setWheelAngle] = useState(0);

  function resetControls() {
    keys.current.clear();
    wheelDrag.current = null;
    steering.current = 0;
    pedals.current = { gas: null, brake: null };
    setWheelAngle(0);
    setPressed({ gas: false, brake: false });
  }

  function pointerAngle(event: PointerEvent<HTMLButtonElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    return Math.atan2(
      event.clientY - bounds.top - bounds.height / 2,
      event.clientX - bounds.left - bounds.width / 2,
    );
  }

  function beginWheel(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || wheelDrag.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    wheelDrag.current = {
      pointer: event.pointerId,
      previous: pointerAngle(event),
    };
  }

  function turnWheel(event: PointerEvent<HTMLButtonElement>) {
    const drag = wheelDrag.current;
    if (drag?.pointer !== event.pointerId) return;
    const angle = pointerAngle(event);
    const delta = Math.atan2(
      Math.sin(angle - drag.previous),
      Math.cos(angle - drag.previous),
    );
    steering.current = Math.max(
      -110,
      Math.min(110, steering.current + (delta * 235) / Math.PI),
    );
    drag.previous = angle;
    setWheelAngle(steering.current);
  }

  function releaseWheel(event: PointerEvent<HTMLButtonElement>) {
    if (wheelDrag.current?.pointer !== event.pointerId) return;
    wheelDrag.current = null;
    steering.current = 0;
    setWheelAngle(0);
  }

  function pedalHandlers(name: keyof typeof pedals.current) {
    function release(event: PointerEvent<HTMLButtonElement>) {
      if (pedals.current[name] !== event.pointerId) return;
      pedals.current[name] = null;
      setPressed((current) => ({ ...current, [name]: false }));
    }
    return {
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (event.button !== 0 || pedals.current[name] !== null) return;
        if (prefs.current.volume > 0) unlockGameSound();
        event.currentTarget.setPointerCapture(event.pointerId);
        pedals.current[name] = event.pointerId;
        setPressed((current) => ({ ...current, [name]: true }));
      },
      onPointerUp: release,
      onPointerCancel: release,
      onLostPointerCapture: release,
    };
  }

  function start() {
    resetControls();
    unlockGameSound();
    race.current = newRace();
    setDash({
      elapsed: 0,
      lap: 1,
      place: racePlace(race.current),
      speed: 0,
      waveNearby: false,
      impact: null,
    });
    countdownStart.current = performance.now();
    setSeconds(raceCountdown);
    setStatus("countdown");
  }
  useEffect(() => {
    const display = viewport.current;
    if (!display) return;
    const webgl = createWebGLRace(display, level);
    renderer.current = webgl;
    setRenderIn3D(webgl !== null);
    if (!webgl) return;
    const resize = new ResizeObserver(() =>
      webgl.draw(frameView.current ?? race.current),
    );
    resize.observe(display);
    return () => {
      resize.disconnect();
      renderer.current = null;
      webgl.dispose();
    };
  }, [level]);
  useEffect(() => {
    if (networked || localStatus !== "countdown") return;
    const timer = window.setInterval(() => {
      const left = Math.max(
        0,
        raceCountdown - (performance.now() - countdownStart.current) / 1000,
      );
      setSeconds(Math.ceil(left));
      if (left === 0) setStatus("racing");
    }, 33);
    return () => window.clearInterval(timer);
  }, [networked, localStatus]);

  useEffect(() => {
    if (status !== "countdown" && status !== "racing") return;
    const value = status === "countdown" ? countdown : 0;
    if (prefs.current.volume <= 0) return;
    if (value > 0 && "speechSynthesis" in window) {
      const language = { az: "az-AZ", tr: "tr-TR", en: "en-US", ru: "ru-RU" }[
        prefs.current.locale
      ];
      const voice = speechSynthesis
        .getVoices()
        .find((item) => item.lang.startsWith(language.slice(0, 2)));
      if (voice) {
        const number = new SpeechSynthesisUtterance(String(value));
        number.voice = voice;
        number.lang = language;
        number.volume = prefs.current.volume;
        speechSynthesis.speak(number);
        return () => speechSynthesis.cancel();
      }
    }
    gameSound("race", value ? "move" : "launch", prefs.current.volume);
  }, [countdown, status]);

  useEffect(() => {
    const surface = canvas.current;
    const context = surface?.getContext("2d", { alpha: false });
    if (!surface || !context) return;
    const draw = () => {
      const scene = frameView.current ?? race.current;
      if (renderer.current) renderer.current.draw(scene);
      else paintRace(surface, context, scene, level);
    };
    let previous = 0,
      displayed = 0,
      drawn = 0,
      transmitted = 0,
      frame = 0;
    let engine: ReturnType<typeof startRaceEngine> = null;
    let heardImpact = -1;
    function loop(now: number) {
      const online = remoteRef.current;
      const dt = previous ? Math.min(0.06, (now - previous) / 1000) : 0;
      previous = now;
      const input: RaceInput = {
        gas:
          pedals.current.gas !== null ||
          keys.current.has("ArrowUp") ||
          keys.current.has("w"),
        brake:
          pedals.current.brake !== null ||
          keys.current.has("ArrowDown") ||
          keys.current.has("s"),
        steer: wheelDrag.current
          ? steering.current / 110
          : Number(keys.current.has("ArrowRight") || keys.current.has("d")) -
            Number(keys.current.has("ArrowLeft") || keys.current.has("a")),
      };
      let state = race.current;
      if (online) {
        if (status === "racing" && online.connected && now - transmitted > 65) {
          online.drive(
            document.hidden ? { gas: false, brake: false, steer: 0 } : input,
          );
          transmitted = now;
        }
        state = raceFromRoom(online.state, online.player, online.names);
        race.current = state;
        const last = frameView.current;
        const blend = Math.min(1, dt * 19);
        const smooth = (old: number, current: number) =>
          old + (current - old) * blend;
        frameView.current =
          last &&
          last.name === state.name &&
          last.rivals.length === state.rivals.length
            ? {
                ...state,
                distance: smooth(last.distance, state.distance),
                lane: smooth(last.lane, state.lane),
                rivals: state.rivals.map((driver, index) => ({
                  ...driver,
                  distance: smooth(
                    last.rivals[index].distance,
                    driver.distance,
                  ),
                  lane: smooth(last.rivals[index].lane, driver.lane),
                })),
              }
            : state;
      } else if (status === "racing" && !document.hidden) {
        advanceRace(state, dt, level, input);
      }
      if (
        status === "racing" &&
        state.impact &&
        state.impactAt > heardImpact &&
        state.elapsed - state.impactAt < 0.35
      ) {
        heardImpact = state.impactAt;
        if (state.impact === "puddle" || state.impact === "wave")
          dropWaterSound("floor", prefs.current.volume);
        else
          gameSound(
            "race",
            ["barrier", "crates", "contact"].includes(state.impact)
              ? "impact"
              : "miss",
            prefs.current.volume,
          );
        vibrateGame(prefs.current.vibration, "hit");
      }
      if (now - drawn >= 1000 / prefs.current.fps - 1) {
        draw();
        drawn = now;
      }
      if (now - displayed > 92 || (state.finish !== null && !online)) {
        if (status === "racing" && prefs.current.volume > 0 && !document.hidden)
          engine ??= startRaceEngine();
        engine?.update(
          state.speed,
          input.gas,
          document.hidden ? 0 : prefs.current.volume,
        );
        setDash({
          elapsed: state.finish ?? state.elapsed,
          lap: Math.min(raceLaps, 1 + Math.floor(state.distance / raceLap)),
          place: racePlace(state),
          speed: state.finish === null ? Math.round(state.speed) : 0,
          waveNearby: state.distance - state.waveDistance < 23,
          impact: state.elapsed - state.impactAt < 1.15 ? state.impact : null,
        });
        displayed = now;
      }
      if (state.finish !== null && !online && status === "racing") {
        setStatus("finished");
        onComplete?.(state.finish);
      }
      else if (online || status === "racing")
        frame = requestAnimationFrame(loop);
    }
    if (networked || status === "racing") frame = requestAnimationFrame(loop);
    else draw();
    function silence() {
      if (document.hidden) engine?.update(0, false, 0);
    }
    document.addEventListener("visibilitychange", silence);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("visibilitychange", silence);
      engine?.stop();
    };
  }, [level, networked, status]);
  useEffect(() => {
    if (status !== "racing") return;
    function drive(event: KeyboardEvent) {
      if (
        event.target instanceof HTMLInputElement ||
        document.querySelector("dialog[open]")
      )
        return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (
        ![
          "ArrowLeft",
          "ArrowRight",
          "ArrowUp",
          "ArrowDown",
          "w",
          "a",
          "s",
          "d",
        ].includes(key)
      )
        return;
      event.preventDefault();
      if (!event.repeat && prefs.current.volume > 0) unlockGameSound();
      keys.current.add(key);
      if (!wheelDrag.current) {
        setWheelAngle(
          110 *
            (Number(keys.current.has("ArrowRight") || keys.current.has("d")) -
              Number(keys.current.has("ArrowLeft") || keys.current.has("a"))),
        );
      }
    }
    function release(event: KeyboardEvent) {
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (!keys.current.delete(key) || wheelDrag.current) return;
      setWheelAngle(
        110 *
          (Number(keys.current.has("ArrowRight") || keys.current.has("d")) -
            Number(keys.current.has("ArrowLeft") || keys.current.has("a"))),
      );
    }
    function visibility() {
      if (document.hidden) resetControls();
    }
    window.addEventListener("keydown", drive);
    window.addEventListener("keyup", release);
    window.addEventListener("blur", resetControls);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.removeEventListener("keydown", drive);
      window.removeEventListener("keyup", release);
      window.removeEventListener("blur", resetControls);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [status]);

  return (
    <section className="race-page">
      <GameVictory
        message={
          status === "finished" &&
          (remote
            ? racePlace(raceFromRoom(remote.state, remote.player, remote.names))
            : dash.place) === 1 &&
          t("Qalib gəldin!")
        }
      />
      <h1>{t("Sahil yarışı")}</h1>
      <div
        className="race-field"
        data-racing={status === "racing" || undefined}
      >
        <canvas
          ref={viewport}
          className="race-webgl"
          hidden={!renderIn3D}
          aria-label={t("Yarış zolaqları")}
        />
        <canvas
          ref={canvas}
          hidden={renderIn3D}
          width={raceViewport.width * 2}
          height={raceViewport.height * 2}
          aria-label={t("Yarış zolaqları")}
        />
        <div className="race-dash">
          <span>
            <Flag size={16} /> {t("Dövrə {0}/{1}", [dash.lap, raceLaps])}
          </span>
          <strong>
            {t("Yer {0}/{1}", [dash.place, remote?.names.length ?? 4])}
          </strong>
          <span>{dash.elapsed.toFixed(1)} s</span>
        </div>
        {status === "racing" && (dash.waveNearby || dash.impact) && (
          <div className="race-wave-warning">
            {dash.impact ? (
              <TriangleAlert size={16} aria-hidden="true" />
            ) : (
              <Waves size={16} aria-hidden="true" />
            )}
            {t(dash.impact ? impactText[dash.impact] : "Arxadan dalğa gəlir")}
          </div>
        )}
        {status === "racing" && (
          <div className="race-speed" aria-hidden="true">
            <Gauge size={17} /> {dash.speed} <small>km/h</small>
          </div>
        )}
        {status === "countdown" && (
          <div className="race-countdown" role="status" aria-live="polite">
            {countdown}
          </div>
        )}
        {(status === "ready" || status === "finished") && (
          <div className="race-overlay">
            <Flag size={30} aria-hidden="true" />
            {status === "finished" && (
              <strong role="status">
                {t("{0}. yer · {1} s", [dash.place, dash.elapsed.toFixed(1)])}
              </strong>
            )}
            {!remote && (
              <button
                type="button"
                className="button button-primary"
                onClick={start}
              >
                {t(status === "ready" ? "Yarışa başla" : "Yenidən")}
              </button>
            )}
          </div>
        )}
      </div>
      <progress
        className="race-progress"
        max={raceLength}
        value={Math.floor(race.current.distance)}
        aria-label={t("Yarışın gedişi")}
      />
      <div className="race-controls">
        <button
          type="button"
          className="race-wheel"
          aria-label={t("Sükan")}
          aria-keyshortcuts="ArrowLeft ArrowRight A D"
          disabled={status !== "racing" || remote?.connected === false}
          onPointerDown={beginWheel}
          onPointerMove={turnWheel}
          onPointerUp={releaseWheel}
          onPointerCancel={releaseWheel}
          onLostPointerCapture={releaseWheel}
        >
          <span
            className="race-wheel-rim"
            style={{ "--wheel-angle": wheelAngle + "deg" } as CSSProperties}
          >
            <span className="race-wheel-marker" />
            <span className="race-wheel-spokes" />
            <span className="race-wheel-hub" />
          </span>
        </button>
        <div className="race-pedals">
          <button
            type="button"
            className="race-pedal race-brake"
            aria-keyshortcuts="ArrowDown S"
            data-pressed={pressed.brake || undefined}
            disabled={status !== "racing" || remote?.connected === false}
            {...pedalHandlers("brake")}
          >
            {t("Tormoz")}
          </button>
          <button
            type="button"
            className="race-pedal race-gas"
            aria-keyshortcuts="ArrowUp W"
            data-pressed={pressed.gas || undefined}
            disabled={status !== "racing" || remote?.connected === false}
            {...pedalHandlers("gas")}
          >
            {t("Qaz pedalı")}
          </button>
        </div>
      </div>
    </section>
  );
}
