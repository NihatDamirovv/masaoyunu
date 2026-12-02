"use client";
import { usePieceDrag } from "./use-piece-drag";

export function useGridDrag(
  cellAttribute: "block-cell" | "naval-cell" | "classic-square",
  onDrop: (piece: number, cell: number) => void,
  touchLift = 35,
) {
  const { drag, handlers } = usePieceDrag<number, number>(
    (x, pointerY, touch) => {
      const y = pointerY - (touch ? touchLift : 0);
      const element = document
        .elementFromPoint(x, y)
        ?.closest(`[data-${cellAttribute}]`);
      return {
        x,
        y,
        target: element
          ? Number(element.getAttribute(`data-${cellAttribute}`))
          : null,
      };
    },
    onDrop,
  );
  return { drag: drag ? { ...drag, cell: drag.target } : null, handlers };
}
