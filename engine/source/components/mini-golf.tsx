"use client";
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from "react";
import { ArrowRight, Flag, Move, RotateCcw, Wind } from "lucide-react";
import {
  golfBotShot,
  golfCourse,
  golfCourses,
  golfHeight,
  golfMinPull,
  golfPull,
  golfRadius,
  golfTheme,
  golfWidth,
  golfWind,
  moveGolf,
  newGolf,
  simulateGolf,
  type GolfPoint,
  type GolfState,
} from "@/lib/games/golf";
import type { Difficulty } from "@/lib/games/bots";
import { gameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import { usePreferences } from "./preferences";
import { GameVictory } from "./game-victory";
import { drawGolfCourse } from "./golf-course-art";
import "./mini-golf.css";

type Remote = {
  state: GolfState;
  player: number;
  names: string[];
  locked: boolean;
  status: string;
  move: (input: Record<string, unknown>) => void;
};
type Ball = GolfState["players"][number];
type Board = Pick<GolfState, "hole" | "rules" | "players" | "turn">;
const shades = ["#65a8ff", "#ff777f", "#69d497", "#e9be61"];
const scale = 2;
const courseBackdrops = new WeakMap<
  HTMLCanvasElement,
  {
    hole: number;
    rules: 1 | 2;
    texture: HTMLCanvasElement;
  }
>();
const terrainNames = { park: "Park", city: "Şəhər", desert: "Quraq sahə" };
const ballOffsets = [
  [0, 0],
  [-15, 0],
  [15, 0],
  [0, -15],
  [0, 15],
  [-15, 15],
  [15, -15],
];
function getBackdrop(canvas: HTMLCanvasElement, hole: number, rules: 1 | 2) {
  const cached = courseBackdrops.get(canvas);
  if (cached?.hole === hole && cached.rules === rules) return cached.texture;
  const texture = cached?.texture ?? document.createElement("canvas");
  texture.width = canvas.width;
  texture.height = canvas.height;
  const ctx = texture.getContext("2d");
  if (!ctx) return texture;
  ctx.scale(scale, scale);
  drawGolfCourse(ctx, hole, rules);
  courseBackdrops.set(canvas, { hole, rules, texture });
  return texture;
}

function paint(
  canvas: HTMLCanvasElement,
  board: Board,
  guide?: GolfPoint,
  position?: GolfPoint,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const { hole, players, turn } = board;
  const rules = board.rules ?? 1;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(getBackdrop(canvas, hole, rules), 0, 0);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const active = position ?? players[turn];
  if (guide && Math.hypot(guide.x, guide.y) >= golfMinPull) {
    const power = Math.min(1, Math.hypot(guide.x, guide.y) / golfPull);
    const { path } = simulateGolf(hole, active, guide, rules);
    ctx.fillStyle = "#fff8d1";
    for (const point of path.slice(1, 4)) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#183531c7";
    ctx.fillRect(95, 444, 130, 5);
    ctx.fillStyle = "#ffe099";
    ctx.fillRect(95, 444, 130 * power, 5);
  }

  const occupied = [active];
  const { cup } = golfCourse(hole, rules);
  const balls = players.map((ball, index) => {
    if (index === turn) return active;
    const offsets =
      ball.complete && ball.x === cup.x && ball.y === cup.y
        ? ballOffsets.slice(1)
        : ballOffsets;
    // A completed ball is parked beside the cup so incoming balls stay visible.
    const points = offsets.map(([x, y]) => ({ x: ball.x + x, y: ball.y + y }));
    const point =
      points.find((point) =>
        occupied.every(
          (other) => Math.hypot(point.x - other.x, point.y - other.y) >= 13,
        ),
      ) ?? ball;
    occupied.push(point);
    return point;
  });
  const drawBall = (ball: GolfPoint, index: number) => {
    const { x, y } = ball;
    const current = index === turn && !players[index].complete;
    ctx.globalAlpha = players[index].complete && index !== turn ? 0.68 : 1;
    if (current) {
      ctx.beginPath();
      ctx.arc(x, y, golfRadius + 4, 0, Math.PI * 2);
      ctx.fillStyle = "#12373375";
      ctx.fill();
      ctx.strokeStyle = "#ffea9e";
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.ellipse(x + 1, y + 3, 7, 4.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "#123733b5";
    ctx.fill();
    const surface = ctx.createRadialGradient(
      x - 2,
      y - 2,
      0,
      x,
      y,
      golfRadius + 1,
    );
    surface.addColorStop(0, "#ffffff");
    surface.addColorStop(0.75, shades[index]);
    surface.addColorStop(1, "#476168");
    ctx.beginPath();
    ctx.arc(x, y, golfRadius + 0.6, 0, Math.PI * 2);
    ctx.fillStyle = surface;
    ctx.fill();
    if (players.length > 1) {
      ctx.font = "bold 7px system-ui";
      ctx.textBaseline = "middle";
      ctx.textAlign = "center";
      ctx.fillStyle = "#1c3940";
      ctx.fillText(String(index + 1), x, y + 0.4);
    }
    ctx.globalAlpha = 1;
  };
  balls.forEach((ball, index) => {
    if (index !== turn) drawBall(ball, index);
  });
  drawBall(active, turn);
}

function aimFrom(state: GolfState) {
  const { cup } = golfCourse(state.hole, state.rules ?? 1);
  const ball = state.players[state.turn];
  return { angle: Math.atan2(cup.y - ball.y, cup.x - ball.x), strength: 70 };
}

export function MiniGolf({
  count = 1,
  bot,
  remote,
}: {
  count?: number;
  bot?: Difficulty;
  remote?: Remote;
}) {
  const { t, preferences, reduceMotion } = usePreferences();
  const [local, setLocal] = useState(() => newGolf(count));
  const s = remote?.state ?? local;
  const canvas = useRef<HTMLCanvasElement>(null);
  const pointer = useRef<{ id: number; start: GolfPoint } | null>(null);
  const previous = useRef(s);
  const [replayBoard, setReplayBoard] = useState<Board | null>(null);
  const [result, setResult] = useState("");
  const keyboard = useRef(aimFrom(s));
  const display = replayBoard ?? s;
  const course = golfCourse(display.hole, display.rules ?? 1);
  const terrain = golfTheme(display.hole);
  const wind = golfWind(display.hole, display.rules ?? 1);
  const windSpeed = Math.round(Math.hypot(wind.x, wind.y) * 260);
  const windAngle = (Math.atan2(wind.y, wind.x) * 180) / Math.PI;
  const windStyle = { "--golf-wind-angle": `${windAngle}deg` } as CSSProperties;
  const botTurn = !!bot && s.turn !== 0 && !s.finished;
  const playable =
    !replayBoard &&
    !s.finished &&
    !botTurn &&
    (!remote || (!remote.locked && remote.player === s.turn));
  const name = (index: number) =>
    remote?.names[index] ??
    (bot
      ? index === 0
        ? t("Sən")
        : t("Bot {0}", [index])
      : "Player " + (index + 1));

  useLayoutEffect(() => {
    const surface = canvas.current;
    if (!surface) return;
    const before = previous.current;
    previous.current = s;
    const event = s.last;
    keyboard.current = aimFrom(s);
    if (
      !event ||
      before.revision + 1 !== s.revision ||
      before.hole !== event.hole
    ) {
      setReplayBoard(null);
      paint(surface, s);
      return;
    }
    pointer.current = null;
    const shot = simulateGolf(event.hole, event.from, event.pull, s.rules ?? 1);
    const board = {
      ...before,
      turn: event.player,
      players: before.players.map((ball, index): Ball =>
        index === event.player
          ? { ...ball, strokes: event.strokes, total: ball.total + 1 }
          : ball,
      ),
    };
    gameSound("golf", "move", preferences.volume);
    vibrateGame(preferences.vibration, "tap");
    let frame = 0;
    let drawn = -Infinity;
    const start = performance.now();
    const duration = Math.max(260, shot.path.length * 11);
    function end() {
      setReplayBoard(null);
      setResult(
        shot.holed ? "Top dəlikdə!" : shot.splash ? "Top suya düşdü." : "",
      );
      if (shot.holed && !s.finished)
        gameSound("golf", "move", preferences.volume);
      if (shot.splash) gameSound("golf", "miss", preferences.volume);
      paint(surface!, s);
    }
    function replay(now: number) {
      const progress = (now - start) / duration;
      if (progress >= 1) {
        end();
        return;
      }
      if (now - drawn >= 1000 / preferences.fps - 1) {
        const step = Math.max(0, progress) * (shot.path.length - 1);
        const first = shot.path[Math.floor(step)];
        const next = shot.path[Math.ceil(step)];
        const fraction = step % 1;
        paint(surface!, board, undefined, {
          x: first.x + (next.x - first.x) * fraction,
          y: first.y + (next.y - first.y) * fraction,
        });
        drawn = now;
      }
      frame = requestAnimationFrame(replay);
    }
    if (reduceMotion) end();
    else {
      setReplayBoard(board);
      paint(surface, board, undefined, event.from);
      frame = requestAnimationFrame(replay);
    }
    return () => cancelAnimationFrame(frame);
  }, [s.revision, reduceMotion]);

  useEffect(() => {
    if (!bot || !botTurn || replayBoard) return;
    const timer = window.setTimeout(() => {
      setLocal((current) => {
        if (current.revision !== s.revision || current.finished) return current;
        return (
          moveGolf(current, { kind: "putt", ...golfBotShot(current, bot) }) ??
          current
        );
      });
    }, 600);
    return () => window.clearTimeout(timer);
  }, [bot, botTurn, replayBoard, s.revision]);

  function shot(vector: GolfPoint) {
    const length = Math.hypot(vector.x, vector.y);
    if (!playable || length < golfMinPull) return;
    const strength = Math.min(1, golfPull / length);
    const input = {
      kind: "putt",
      x: Math.round(vector.x * strength),
      y: Math.round(vector.y * strength),
    };
    if (remote) remote.move(input);
    else
      setLocal((state) =>
        state.revision === s.revision
          ? (moveGolf(state, input) ?? state)
          : state,
      );
  }
  function point(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - box.left) * golfWidth) / box.width,
      y: ((event.clientY - box.top) * golfHeight) / box.height,
    };
  }
  function vector(event: PointerEvent<HTMLCanvasElement>) {
    if (!pointer.current || pointer.current.id !== event.pointerId) return null;
    const at = point(event);
    return {
      x: pointer.current.start.x - at.x,
      y: pointer.current.start.y - at.y,
    };
  }
  function cancel(event: PointerEvent<HTMLCanvasElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    if (!replayBoard) paint(event.currentTarget, s);
  }
  function reset() {
    const fresh = newGolf(count);
    pointer.current = null;
    previous.current = fresh;
    keyboard.current = aimFrom(fresh);
    setReplayBoard(null);
    setResult("");
    setLocal(fresh);
    if (canvas.current) paint(canvas.current, fresh);
  }

  const winner =
    s.winners.length === 1
      ? t("{0} qalib gəldi!", [name(s.winners[0])])
      : t("Heç-heçə");
  const complete = s.finished && !replayBoard;
  return (
    <section className="mini-golf">
      <GameVictory
        message={
          complete &&
          s.winners.length === 1 &&
          s.players.length > 1 &&
          (remote
            ? s.winners.includes(remote.player)
            : !bot || s.winners.includes(0)) &&
          winner
        }
      />
      <header>
        <h1>{t("Mini-qolf")}</h1>
        {!remote && (
          <button
            type="button"
            className="m-icon"
            onClick={reset}
            aria-label={t("Yenidən")}
          >
            <RotateCcw size={19} />
          </button>
        )}
      </header>
      <div className="golf-scores">
        {display.players.map((ball, index) => (
          <div
            key={index}
            data-turn={(!complete && display.turn === index) || undefined}
          >
            <i style={{ background: shades[index] }}>{index + 1}</i>
            <b>{name(index)}</b>
            <strong>
              {t("Zərbə {0}/{1}", [ball.strokes, s.strokeLimit ?? 6])}
            </strong>
            <small>{t("Cəmi {0} zərbə", [ball.total])}</small>
          </div>
        ))}
      </div>
      <div className="golf-field">
        <div className="golf-hud">
          <span>
            <Flag size={15} />{" "}
            {t("Dəlik {0}/{1}", [display.hole + 1, golfCourses.length])} · Par{" "}
            {course.par}
          </span>
          <span>{t(terrainNames[terrain])}</span>
          {windSpeed > 0 && (
            <span className="golf-wind" style={windStyle}>
              <Wind size={14} />{" "}
              <span className="golf-wind-label">{t("Külək")}</span>
              <ArrowRight size={15} className="golf-wind-arrow" /> {windSpeed}{" "}
              {t("km/saat")}
            </span>
          )}
        </div>
        {windSpeed > 0 && (
          <div className="golf-wind-gusts" style={windStyle} aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        )}
        <canvas
          ref={canvas}
          width={golfWidth * scale}
          height={golfHeight * scale}
          tabIndex={0}
          aria-label={t("Qolf meydançası")}
          data-revision={s.revision}
          onPointerDown={(event) => {
            if (!playable || !event.isPrimary || event.button !== 0) return;
            pointer.current = { id: event.pointerId, start: point(event) };
            event.currentTarget.setPointerCapture(event.pointerId);
          }}
          onPointerMove={(event) => {
            const guide = vector(event);
            if (playable && guide) paint(event.currentTarget, s, guide);
          }}
          onPointerUp={(event) => {
            const stroke = vector(event);
            cancel(event);
            if (stroke) shot(stroke);
          }}
          onLostPointerCapture={cancel}
          onPointerCancel={cancel}
          onKeyDown={(event) => {
            if (
              !playable ||
              ![
                "ArrowLeft",
                "ArrowRight",
                "ArrowUp",
                "ArrowDown",
                " ",
                "Enter",
              ].includes(event.key)
            )
              return;
            event.preventDefault();
            const aim = keyboard.current;
            if (event.key === "ArrowLeft") aim.angle -= Math.PI / 24;
            if (event.key === "ArrowRight") aim.angle += Math.PI / 24;
            if (event.key === "ArrowUp")
              aim.strength = Math.min(golfPull, aim.strength + 7);
            if (event.key === "ArrowDown")
              aim.strength = Math.max(golfMinPull + 1, aim.strength - 7);
            const pull = {
              x: Math.cos(aim.angle) * aim.strength,
              y: Math.sin(aim.angle) * aim.strength,
            };
            if (event.key === " " || event.key === "Enter") {
              if (!event.repeat) shot(pull);
            } else paint(event.currentTarget, s, pull);
          }}
        />
        {complete && (
          <div className="golf-finish">
            <strong>
              {s.players.length === 1
                ? t("{0} zərbə ilə bitirdin.", [s.players[0].total])
                : winner}
            </strong>
            {!remote && (
              <button
                type="button"
                className="button button-primary"
                onClick={reset}
              >
                {t("Yenidən")}
              </button>
            )}
          </div>
        )}
      </div>
      <p className="golf-status" role="status">
        {remote?.status
          ? t(remote.status)
          : complete
            ? t("Oyun bitdi")
            : replayBoard
              ? t("Top hərəkətdədir…")
              : [
                  result && t(result),
                  s.players.length > 1 && t("{0} oynayır", [name(s.turn)]),
                ]
                  .filter(Boolean)
                  .join(" · ")}
      </p>
      <p className="golf-hint">
        <Move size={16} /> {t("Topu vurmaq üçün barmağını geri çək və burax.")}
      </p>
    </section>
  );
}
