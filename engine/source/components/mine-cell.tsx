"use client";
import { useEffect, useRef, type ReactNode } from "react";

type Mark = "reveal" | "flag" | "question" | "chord";

export function MineCell({
  disabled,
  label,
  className,
  onMove,
  opened = false,
  mode = "reveal",
  children,
}: {
  disabled: boolean;
  label: string;
  className: string;
  onMove: (kind: Mark) => void;
  opened?: boolean;
  mode?: "reveal" | "flag";
  children: ReactNode;
}) {
  const action = useRef(onMove);
  action.current = onMove;
  const tap = useRef<ReturnType<typeof setTimeout> | null>(null);
  const press = useRef<ReturnType<typeof setTimeout> | null>(null);
  const origin = useRef<{ id: number; x: number; y: number } | null>(null);
  const swallow = useRef(false);
  const touch = useRef(0);
  const cancelTap = () => {
    if (tap.current !== null) clearTimeout(tap.current);
    tap.current = null;
  };
  const cancelPress = () => {
    if (press.current !== null) clearTimeout(press.current);
    press.current = null;
    origin.current = null;
  };
  useEffect(() => {
    if (disabled) {
      cancelTap();
      cancelPress();
    }
    return () => {
      cancelTap();
      cancelPress();
    };
  }, [disabled, opened]);

  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      disabled={disabled}
      onPointerDown={(event) => {
        if (opened || !event.isPrimary || event.button !== 0) return;
        swallow.current = false;
        if (event.pointerType !== "touch" && event.pointerType !== "pen")
          return;
        touch.current = Date.now();
        origin.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
        };
        press.current = setTimeout(() => {
          cancelTap();
          swallow.current = true;
          action.current("flag");
        }, 355);
      }}
      onPointerMove={(event) => {
        const start = origin.current;
        if (
          start?.id === event.pointerId &&
          Math.hypot(event.clientX - start.x, event.clientY - start.y) > 9
        ) {
          cancelPress();
          swallow.current = true;
        }
      }}
      onPointerUp={cancelPress}
      onPointerLeave={cancelPress}
      onPointerCancel={cancelPress}
      onContextMenu={(event) => {
        event.preventDefault();
        if (opened || Date.now() - touch.current < 900) return;
        cancelTap();
        action.current("flag");
      }}
      onKeyDown={(event) => {
        if (!opened && (event.key.toLowerCase() === "f" || event.key === "?")) {
          event.preventDefault();
          if (!event.repeat) {
            cancelTap();
            action.current(event.key === "?" ? "question" : "flag");
          }
        }
      }}
      onClick={(event) => {
        if (opened) {
          action.current("chord");
          return;
        }
        if (swallow.current) {
          swallow.current = false;
          return;
        }
        if (tap.current !== null) {
          cancelTap();
          action.current("question");
          return;
        }
        if (event.detail === 0) {
          action.current(mode);
          return;
        }
        tap.current = setTimeout(() => {
          tap.current = null;
          action.current(mode);
        }, 220);
      }}
    >
      {children}
    </button>
  );
}
