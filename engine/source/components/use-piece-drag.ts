"use client";
import { useRef, useState, type PointerEvent } from "react";

type Point<T> = { x: number; y: number; target: T | null };
type Drag<Source, Target> = Point<Target> & { piece: Source };
type Pointer = { id: number; x: number; y: number; moved: boolean };

export function usePieceDrag<Source, Target>(
  locate: (x: number, y: number, touch: boolean) => Point<Target>,
  onDrop: (piece: Source, target: Target) => void,
) {
  const active = useRef<Pointer | null>(null);
  const swallowed = useRef<number | null>(null);
  const [drag, setDrag] = useState<Drag<Source, Target> | null>(null);
  function clear(event: PointerEvent<HTMLButtonElement>) {
    if (active.current?.id !== event.pointerId) return;
    active.current = null;
    setDrag(null);
  }
  function handlers(
    piece: Source,
    onSelect: () => void,
    draggable = true,
    tapSelect = true,
  ) {
    const point = (event: PointerEvent<HTMLButtonElement>) =>
      locate(event.clientX, event.clientY, event.pointerType !== "mouse");
    return {
      onClick(event: React.MouseEvent<HTMLButtonElement>) {
        const suppress = event.detail !== 0 && swallowed.current !== null;
        swallowed.current = null;
        if (!suppress && (tapSelect || event.detail === 0)) onSelect();
      },
      onPointerDown(event: PointerEvent<HTMLButtonElement>) {
        swallowed.current = null;
        if (!draggable || !event.isPrimary || event.button !== 0) return;
        active.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          moved: false,
        };
        event.currentTarget.setPointerCapture(event.pointerId);
      },
      onPointerMove(event: PointerEvent<HTMLButtonElement>) {
        const pointer = active.current;
        if (pointer?.id !== event.pointerId) return;
        pointer.moved ||=
          Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 6;
        if (pointer.moved) setDrag({ piece, ...point(event) });
      },
      onPointerUp(event: PointerEvent<HTMLButtonElement>) {
        const pointer = active.current;
        if (pointer?.id !== event.pointerId) return;
        const { target } = point(event);
        clear(event);
        if (pointer.moved) {
          swallowed.current = event.pointerId;
          if (target !== null) onDrop(piece, target);
        }
      },
      onLostPointerCapture: clear,
      onPointerCancel: clear,
    };
  }
  return { drag, handlers };
}
