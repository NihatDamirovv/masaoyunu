"use client";
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { useGridDrag } from "./use-grid-drag";
import {
  fleetRemaining,
  navyLengths,
  shipCells,
  sunkShips,
  type NavalView,
  type Shot,
} from "@/lib/games/naval";
import { usePreferences } from "./preferences";
import "./classic-games.css";
import "./game-polish.css";
import { gameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import { GameVictory } from "./game-victory";

type NavalAction = {
  index?: number;
  length?: number;
  vertical?: boolean;
  auto?: boolean;
};
const coordinate = (i: number, size: number) =>
  String.fromCharCode(65 + Math.floor(i / size)) + ((i % size) + 1);

function Ship({
  length,
  vertical = false,
}: {
  length: number;
  vertical?: boolean;
}) {
  return (
    <span
      className={vertical ? "sea-ship sea-vertical" : "sea-ship"}
      style={{ "--length": length } as CSSProperties}
      aria-hidden="true"
    >
      <i />
      <i />
      <i />
    </span>
  );
}
function Ocean({
  size,
  title,
  ships,
  shots,
  preview = [],
  onCell,
  allowed,
  placement = false,
  salvo,
  firing = false,
}: {
  size: number;
  title: string;
  ships: number[][];
  shots: Shot[];
  preview?: number[];
  onCell: (i: number) => void;
  allowed: (i: number) => boolean;
  placement?: boolean;
  salvo?: { index: number; phase: "flight" | "impact"; hit: boolean };
  firing?: boolean;
}) {
  const { t } = usePreferences();
  const marks = new Map(shots.map((shot) => [shot.index, shot.hit]));
  const cellsWithShips = new Set(ships.flat());
  const sunk = new Set(
    ships
      .filter((ship) => ship.every((cell) => marks.get(cell) === true))
      .flat(),
  );
  return (
    <div
      className="sea-coordinates"
      style={{ "--sea-size": size } as CSSProperties}
    >
      <div className="sea-columns" aria-hidden="true">
        {Array.from({ length: size }, (_, i) => (
          <span key={i}>{i + 1}</span>
        ))}
      </div>
      <div className="sea-rows" aria-hidden="true">
        {Array.from({ length: size }, (_, i) => (
          <span key={i}>{String.fromCharCode(65 + i)}</span>
        ))}
      </div>
      <div className="sea-grid" role="group" aria-label={title}>
        {Array.from({ length: size * size }, (_, i) => {
          const hit = marks.get(i);
          return (
            <button
              type="button"
              key={i}
              data-naval-cell={placement ? i : undefined}
              data-sea-fire={firing || undefined}
              disabled={!allowed(i)}
              className={`${sunk.has(i) ? "sea-sunk" : hit ? "sea-hit" : hit === false ? "sea-miss" : ""} ${preview.includes(i) ? "sea-preview" : ""}`}
              aria-label={`${coordinate(i, size)} · ${t(hit === true ? "İsabət" : hit === false ? "Su" : cellsWithShips.has(i) ? "Gəmi" : "Xana")}`}
              onClick={() => onCell(i)}
            >
              {hit === true ? (
                <span>✹</span>
              ) : hit === false ? (
                <span>×</span>
              ) : null}
              {salvo?.index === i && (
                <i
                  className={`sea-salvo sea-${salvo.phase} ${salvo.hit ? "sea-explosion" : "sea-splash"}`}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
        <div className="sea-hulls" aria-hidden="true">
          {ships.map((ship) => {
            const start = ship[0],
              vertical = ship[1] - start === size;
            return (
              <div
                key={start}
                style={{
                  gridRow: `${Math.floor(start / size) + 1} / span ${vertical ? ship.length : 1}`,
                  gridColumn: `${(start % size) + 1} / span ${vertical ? 1 : ship.length}`,
                }}
              >
                <Ship length={ship.length} vertical={vertical} />
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
export function NavalBoard({
  state,
  move,
  locked,
  online = false,
  canFire = true,
  starts = true,
  award,
}: {
  state: NavalView;
  move: (input: NavalAction) => void;
  locked: boolean;
  online?: boolean;
  canFire?: boolean;
  starts?: boolean;
  award?: string;
}) {
  const { t, preferences, reduceMotion } = usePreferences();
  const [vertical, setVertical] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [shown, setShown] = useState<[number, number]>([
    state.shots.length,
    state.botShots.length,
  ]);
  const [moment, setMoment] = useState<"flight" | "impact" | null>(null);
  const outbound = state.shots[shown[0]],
    inbound = state.botShots[shown[1]];
  const side =
    outbound &&
    (!inbound || (starts ? shown[0] <= shown[1] : shown[0] < shown[1]))
      ? 0
      : 1;
  const next = side === 0 ? outbound : inbound;
  const animating = !!next;
  useEffect(() => {
    if (state.phase === "setup") {
      setShown([0, 0]);
      setMoment(null);
    }
  }, [state.phase]);
  useEffect(() => {
    if (!next) return;
    const shot = next;
    const flight = reduceMotion ? 0 : 390;
    const impact = reduceMotion ? 130 : 440;
    setMoment("flight");
    gameSound("naval", "launch", preferences.volume);
    const landing = setTimeout(() => {
      setMoment("impact");
      gameSound("naval", shot.hit ? "impact" : "miss", preferences.volume);
      if (shot.hit) vibrateGame(preferences.vibration, "hit");
    }, flight);
    const finish = setTimeout(() => {
      setMoment(null);
      setShown((previous) =>
        side === 0
          ? [previous[0] + 1, previous[1]]
          : [previous[0], previous[1] + 1],
      );
    }, flight + impact);
    return () => {
      clearTimeout(landing);
      clearTimeout(finish);
    };
  }, [
    side,
    next?.index,
    next?.hit,
    reduceMotion,
    preferences.volume,
    preferences.vibration,
  ]);
  const visibleShots = state.shots.slice(
    0,
    shown[0] + Number(moment === "impact" && side === 0),
  );
  const visibleIncoming = state.botShots.slice(
    0,
    shown[1] + Number(moment === "impact" && side === 1),
  );
  const visibleSunk = sunkShips(state.sunk, visibleShots);
  const salvo =
    next && moment
      ? { index: next.index, hit: next.hit, phase: moment }
      : undefined;
  const size = state.size ?? 6;
  const remaining = fleetRemaining(state.own, size);
  const length =
    selected !== null && remaining.includes(selected) ? selected : remaining[0];
  const occupied = new Set(state.own.flat());
  const setup = state.phase === "setup" && remaining.length > 0;
  const legalPlacement = (index: number, ship: number) => {
    const cells = shipCells(index, ship, vertical, size);
    return cells && !cells.some((i) => occupied.has(i)) ? cells : null;
  };
  function place(ship: number, index: number) {
    if (
      !setup ||
      locked ||
      !remaining.includes(ship) ||
      !legalPlacement(index, ship)
    )
      return;
    move({ length: ship, index, vertical });
  }
  const { drag, handlers } = useGridDrag("naval-cell", place);
  const preview =
    drag?.cell != null ? (legalPlacement(drag.cell, drag.piece) ?? []) : [];
  const canShoot =
    state.phase === "playing" && !locked && canFire && !animating;
  return (
    <div className="sea-panel">
      <GameVictory
        message={!animating && state.outcome === "won" && t("Qalib gəldin!")}
      />
      <div className="sea-status">
        <strong>
          {t("Batırılan gəmilər")} {visibleSunk.length}/
          {navyLengths(size).length}
        </strong>
        {online && state.phase === "playing" && (
          <span role="status">
            {t(
              animating
                ? "Gözlə…"
                : canFire
                  ? "Növbə səndədir"
                  : "Rəqib oynayır…",
            )}
          </span>
        )}
      </div>
      {setup && (
        <div className="sea-placement-actions">
          <button
            className="button button-light"
            disabled={locked}
            onClick={() => setVertical(!vertical)}
          >
            {t(vertical ? "Şaquli" : "Üfüqi")} ↻
          </button>
          <button
            className="button button-light"
            disabled={locked}
            onClick={() => move({ auto: true })}
          >
            {t("Təsadüfi yerləşdir")}
          </button>
        </div>
      )}
      {state.phase === "setup" && !setup && (
        <p role="status">{t("Rəqib gəmilərini yerləşdirir…")}</p>
      )}
      <div
        className={
          state.phase === "setup" ? "sea-setup-layout" : "sea-battle-layout"
        }
      >
        {setup && (
          <div className="sea-tray" aria-label={t("Gəmilər")}>
            {remaining.map((ship, i) => (
              <button
                key={`${ship}-${i}`}
                type="button"
                className="sea-tray-ship"
                disabled={locked}
                aria-label={t("Gəmi {0} · {1} xana", [i + 1, ship])}
                aria-pressed={length === ship}
                {...handlers(ship, () => setSelected(ship))}
              >
                <Ship length={ship} />
              </button>
            ))}
          </div>
        )}
        {state.phase !== "setup" && (
          <div>
            <h2>{t("Rəqibin dənizi")}</h2>
            <Ocean
              size={size}
              title={t("Rəqibin dənizi")}
              ships={
                !animating && state.revealed ? state.revealed : visibleSunk
              }
              shots={visibleShots}
              salvo={side === 0 ? salvo : undefined}
              firing
              onCell={(index) => move({ index })}
              allowed={(index) =>
                canShoot && !state.shots.some((shot) => shot.index === index)
              }
            />
          </div>
        )}
        <div>
          <h2>{t("Sənin donanman")}</h2>
          <Ocean
            size={size}
            title={t("Sənin donanman")}
            ships={state.own}
            shots={visibleIncoming}
            salvo={side === 1 ? salvo : undefined}
            preview={preview}
            placement={setup}
            onCell={(index) => place(length, index)}
            allowed={(index) =>
              setup && !locked && !!legalPlacement(index, length)
            }
          />
        </div>
      </div>
      {!animating && state.outcome !== "playing" && (
        <p role="status">
          {t(
            award
              ? "Təbriklər, mükafat qazandınız!"
              : state.outcome === "won"
                ? "Donanmanı məğlub etdin!"
                : "Bu dəfə alınmadı.",
          )}
          {award && ` ${award}`}
        </p>
      )}
      {drag &&
        createPortal(
          <div className="sea-drag-ghost" style={{ left: drag.x, top: drag.y }}>
            <Ship length={drag.piece} vertical={vertical} />
          </div>,
          document.body,
        )}
    </div>
  );
}
