"use client";
import type { CSSProperties } from "react";
export const nardeRollTime = 880;
export const nardeRollStagger = 54;
export const nardeRollFinish = nardeRollTime + nardeRollStagger;
const pips: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};
const angles: Record<number, [number, number]> = {
  1: [0, 0],
  2: [-90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [90, 0],
  6: [0, 180],
};
export function NardeDie({
  value,
  player = 0,
  rolling = false,
  index = 0,
}: {
  value: number;
  player?: number;
  rolling?: boolean;
  index?: number;
}) {
  const [x, y] = angles[value] || angles[1];
  return (
    <span
      className={`nd-die-scene ${rolling ? "nd-die-tumbling" : ""}`}
      role="img"
      aria-label={String(value)}
      style={
        {
          "--die-x": `${x}deg`,
          "--die-y": `${y}deg`,
          "--die-delay": `${index * nardeRollStagger}ms`,
          "--die-duration": `${nardeRollTime}ms`,
          "--die-travel": index ? 1 : -1,
          "--throw-side": player === 0 ? -1 : 1,
          "--die-rest": index ? "13deg" : "-10deg",
        } as CSSProperties
      }
    >
      <span className="nd-die-flight">
        <span className={rolling ? "nd-real-die" : "nd-flat-die"}>
          {(rolling ? [1, 6, 2, 5, 3, 4] : [value]).map((face, i) => (
            <span
              key={face}
              className={`nd-die-face ${rolling ? `nd-face-${i}` : "nd-face-result"}`}
              aria-hidden="true"
            >
              {Array.from({ length: 9 }, (_, n) => (
                <i key={n} className={pips[face].includes(n) ? "nd-pip" : ""} />
              ))}
            </span>
          ))}
        </span>
      </span>
    </span>
  );
}
