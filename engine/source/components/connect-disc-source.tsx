"use client";
import { useRef } from "react";
import { createPortal } from "react-dom";
import { usePieceDrag } from "./use-piece-drag";
import type { Disc } from "@/lib/games/connect";
import { usePreferences } from "./preferences";
import "./table-interactions.css";

export function ConnectDiscSource({
  disc,
  locked,
  drop,
}: {
  disc: Disc;
  locked: boolean;
  drop: (column: number) => void;
}) {
  const { t } = usePreferences();
  const source = useRef<HTMLButtonElement>(null);
  const { drag, handlers } = usePieceDrag<Disc, number>(
    (x, y) => {
      const node = document
        .elementFromPoint(x, y)
        ?.closest("[data-connect-column]");
      const column = node?.getAttribute("data-connect-column");
      return { x, y, target: column == null ? null : Number(column) };
    },
    (_, column) => {
      if (!locked) drop(column);
    },
  );
  return (
    <div className="connect-disc-source">
      <button
        type="button"
        ref={source}
        disabled={locked}
        aria-label={t("Daşı sütuna sürüşdür")}
        {...handlers(disc, () =>
          source.current
            ?.closest(".connect-playfield")
            ?.querySelector<HTMLButtonElement>(
              ".connect-column-controls button:not(:disabled)",
            )
            ?.focus(),
        )}
      >
        <span className={`connect-disc disc-${disc}`} aria-hidden="true" />
      </button>
      {drag &&
        createPortal(
          <span
            className={`connect-disc disc-${disc} connect-drag-ghost`}
            aria-hidden="true"
            style={{ left: drag.x, top: drag.y }}
          />,
          document.body,
        )}
    </div>
  );
}
