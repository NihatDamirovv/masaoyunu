"use client";
import { useRef, type ReactNode, type PointerEvent } from "react";
import { createPortal } from "react-dom";
import { usePreferences } from "./preferences";
export function DismissibleNotice({
  message,
  onClose,
  children,
  alert = true,
}: {
  message: string;
  onClose: () => void;
  children?: ReactNode;
  alert?: boolean;
}) {
  const start = useRef<number | null>(null),
    { t } = usePreferences();
  function down(e: PointerEvent<HTMLElement>) {
    if ((e.target as Element).closest("button,a")) return;
    start.current = e.clientY;
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  if (typeof document === "undefined") return null;
  return createPortal(
    <aside
      className="masa-game-toast"
      role={alert ? "alert" : "status"}
      onPointerDown={down}
      onPointerUp={(e) => {
        if (start.current !== null && e.clientY - start.current < -32)
          onClose();
        start.current = null;
      }}
      onPointerCancel={() => {
        start.current = null;
      }}
    >
      <div>
        <p>{message}</p>
        {children}
      </div>
      <button
        className="masa-toast-close"
        aria-label={t("Bağla")}
        onClick={onClose}
      >
        ×
      </button>
    </aside>,
    document.body,
  );
}
