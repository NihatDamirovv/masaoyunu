"use client";
import { useRef, type PointerEvent } from "react";

export function useBoardSwipe(
  onSwipe: (direction: "left" | "right" | "up" | "down") => void,
  enabled = true,
) {
  const start = useRef<{ id: number; x: number; y: number } | null>(null);
  function cancel(event: PointerEvent<HTMLElement>) {
    if (start.current?.id === event.pointerId) start.current = null;
  }
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (!enabled || !event.isPrimary || event.button !== 0) return;
      start.current = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      };
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const origin = start.current;
      if (!origin || origin.id !== event.pointerId) return;
      cancel(event);
      const dx = event.clientX - origin.x,
        dy = event.clientY - origin.y;
      if (!enabled || Math.max(Math.abs(dx), Math.abs(dy)) < 25) return;
      onSwipe(
        Math.abs(dx) > Math.abs(dy)
          ? dx < 0
            ? "left"
            : "right"
          : dy < 0
            ? "up"
            : "down",
      );
    },
    onPointerCancel: cancel,
    onLostPointerCapture: cancel,
  };
}
