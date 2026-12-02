"use client";

import { useRef, useState, type PointerEvent } from "react";
import { slideTravel } from "@/lib/games/sliding";

type Pointer = {
  id: number;
  from: number;
  x: number;
  y: number;
  width: number;
  moved: boolean;
};
type Travel = { from: number; x: number; y: number };

export function useSlideDrag(
  empty: number,
  size: number,
  move: (from: number) => void,
) {
  const [drag, setDrag] = useState<Travel | null>(null);
  const pointer = useRef<Pointer | null>(null);
  function clear(event: PointerEvent<HTMLButtonElement>) {
    if (pointer.current?.id !== event.pointerId) return;
    pointer.current = null;
    setDrag(null);
  }
  function gestures(from: number) {
    return {
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        if (!event.isPrimary || event.button !== 0 || pointer.current) return;
        pointer.current = {
          id: event.pointerId,
          from,
          x: event.clientX,
          y: event.clientY,
          width: event.currentTarget.getBoundingClientRect().width,
          moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLButtonElement>) {
        const press = pointer.current;
        if (press?.id !== event.pointerId) return;
        const dx = event.clientX - press.x,
          dy = event.clientY - press.y;
        press.moved ||= Math.hypot(dx, dy) > 5;
        if (press.moved) {
          const { x, y } = slideTravel(
            press.from,
            empty,
            size,
            dx,
            dy,
            press.width,
          );
          setDrag({ from: press.from, x, y });
        }
      },
      onPointerUp(event: PointerEvent<HTMLButtonElement>) {
        const press = pointer.current;
        if (press?.id !== event.pointerId) return;
        const dx = event.clientX - press.x,
          dy = event.clientY - press.y;
        press.moved ||= Math.hypot(dx, dy) > 5;
        clear(event);
        if (
          press.moved &&
          slideTravel(press.from, empty, size, dx, dy, press.width).commit
        )
          move(press.from);
      },
      onPointerCancel: clear,
      onLostPointerCapture: clear,
      onClick(event: React.MouseEvent<HTMLButtonElement>) {
        if (event.detail === 0) move(from);
      },
    };
  }
  return { drag, gestures };
}
