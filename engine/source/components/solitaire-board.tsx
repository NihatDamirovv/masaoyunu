"use client";

import type { CSSProperties } from "react";
import { createPortal } from "react-dom";
import {
  canMoveSolitaire,
  solitaireCards,
  rank,
  red,
  suit,
  type SolitaireState,
} from "@/lib/games/solitaire";
import { usePieceDrag } from "./use-piece-drag";
import { usePreferences } from "./preferences";
import "./table-interactions.css";

export type CardSource = { from: string; index?: number };
const suits = ["♠", "♥", "♦", "♣"];
const rankName = (id: number) =>
  (({ 1: "A", 11: "J", 12: "Q", 13: "K" }) as Record<number, string>)[
    rank(id)
  ] ?? String(rank(id));
const pips: Record<number, number[]> = {
  1: [12],
  2: [1, 23],
  3: [1, 12, 23],
  4: [0, 2, 22, 24],
  5: [0, 2, 12, 22, 24],
  6: [0, 2, 11, 13, 22, 24],
  7: [0, 2, 7, 11, 13, 22, 24],
  8: [0, 2, 7, 11, 13, 17, 22, 24],
  9: [0, 2, 6, 8, 12, 16, 18, 22, 24],
  10: [0, 2, 4, 6, 8, 16, 18, 20, 22, 24],
};
function Card({ id }: { id: number }) {
  const value = rank(id),
    symbol = suits[suit(id)];
  return (
    <span className={`kl-card ${red(id) ? "kl-red" : ""}`} aria-hidden="true">
      <span className="kl-corner">
        {rankName(id)}
        <br />
        {symbol}
      </span>
      <span className="kl-corner kl-opposite">
        {rankName(id)}
        <br />
        {symbol}
      </span>
      {value <= 10 ? (
        <span className={`kl-pips ${value === 1 ? "kl-ace" : ""}`}>
          {pips[value].map((at) => (
            <span
              key={at}
              style={{
                left: `${18 + (at % 5) * 16}%`,
                top: `${14 + Math.floor(at / 5) * 18}%`,
              }}
            >
              {symbol}
            </span>
          ))}
        </span>
      ) : (
        <span className="kl-court">
          {{ 11: "♞", 12: "♛", 13: "♚" }[value as 11 | 12 | 13]}
          <small>{symbol}</small>
        </span>
      )}
    </span>
  );
}

export function SolitaireBoard({
  state,
  locked,
  selected,
  select,
  move,
}: {
  state: SolitaireState;
  locked: boolean;
  selected: CardSource | null;
  select: (source: CardSource | null) => void;
  move: (input: Record<string, unknown>) => void;
}) {
  const { t } = usePreferences();
  function drop(source: CardSource, to: string) {
    if (!locked && canMoveSolitaire(state, source.from, to, source.index))
      move({ kind: "move", ...source, to });
  }
  const { drag, handlers } = usePieceDrag<CardSource, string>(
    (x, pointerY, touch) => {
      const y = pointerY - (touch ? 22 : 0);
      const target =
        document
          .elementFromPoint(x, y)
          ?.closest("[data-sol-pile]")
          ?.getAttribute("data-sol-pile") ?? null;
      return { x, y, target };
    },
    drop,
  );
  const active = drag?.piece ?? selected;
  const allowed = (to: string) =>
    !!active && canMoveSolitaire(state, active.from, to, active.index);
  const choose = (source: CardSource) => {
    if (locked) return;
    if (
      selected &&
      canMoveSolitaire(state, selected.from, source.from, selected.index)
    )
      drop(selected, source.from);
    else
      select(
        solitaireCards(state, source.from, source.index).length ? source : null,
      );
  };
  const ghost = drag
    ? solitaireCards(state, drag.piece.from, drag.piece.index)
    : [];
  const width = drag
    ? (document.querySelector(".kl-table .kl-stock")?.getBoundingClientRect()
        .width ?? 42)
    : 42;
  const selectedFrom = (from: string) => active?.from === from;
  return (
    <div className="kl-table">
      <div className="kl-row">
        <button
          type="button"
          className={`kl-slot kl-stock ${state.stock.length ? "kl-back" : ""}`}
          aria-label={t("Dəstədən kart aç")}
          disabled={
            locked ||
            (!state.stock.length &&
              (!state.waste.length ||
                (state.difficulty === "hard" && state.passes >= 2)))
          }
          onClick={() => move({ kind: "draw" })}
        >
          {state.stock.length ? <small>{state.stock.length}</small> : "↻"}
        </button>
        <button
          type="button"
          className={`kl-slot ${selectedFrom("waste") ? "kl-selected" : ""}`}
          disabled={locked || !state.waste.length}
          aria-label={
            state.waste.length
              ? `${t("Açıq kart")} · ${rankName(state.waste.at(-1)!)}${suits[suit(state.waste.at(-1)!)]}`
              : t("Açıq kart")
          }
          {...handlers({ from: "waste" }, () => choose({ from: "waste" }))}
        >
          {state.waste.length > 0 && <Card id={state.waste.at(-1)!} />}
        </button>
        <span />
        {state.foundations.map((pile, i) => {
          const from = "f" + i;
          return (
            <button
              type="button"
              key={i}
              data-sol-pile={from}
              className={`kl-slot ${selectedFrom(from) ? "kl-selected" : ""} ${allowed(from) ? "kl-target" : ""}`}
              aria-label={t("Yığım {0}", [i + 1])}
              disabled={locked}
              {...handlers({ from }, () => choose({ from }), !!pile.length)}
            >
              {pile.length ? (
                <Card id={pile.at(-1)!} />
              ) : (
                <span className="kl-placeholder" aria-hidden="true">
                  {suits[i]}
                </span>
              )}
            </button>
          );
        })}
      </div>
      <div className="kl-row kl-columns" role="group" aria-label="Solitaire">
        {state.tableau.map((pile, col) => {
          const from = "t" + col;
          return (
            <div
              className={`kl-column ${allowed(from) ? "kl-target" : ""}`}
              key={col}
              data-sol-pile={from}
              style={
                {
                  "--pile-depth": Math.max(0, pile.length - 1),
                } as CSSProperties
              }
            >
              <button
                type="button"
                className="kl-slot kl-empty"
                disabled={locked}
                aria-label={t("Sütun {0}", [col + 1])}
                onClick={() => selected && drop(selected, from)}
              />
              {pile.map((c, index) => (
                <button
                  type="button"
                  key={c.up ? c.id : "hidden" + index}
                  className={`kl-slot kl-stacked ${!c.up ? "kl-back" : ""} ${selectedFrom(from) && index >= (active?.index ?? 0) ? "kl-selected" : ""}`}
                  style={{ "--card-position": index } as CSSProperties}
                  disabled={locked || !c.up}
                  aria-label={`${t("Sütun {0}", [col + 1])} · ${c.up ? rankName(c.id) + suits[suit(c.id)] : "✦"}`}
                  {...handlers({ from, index }, () => choose({ from, index }))}
                >
                  {c.up && <Card id={c.id} />}
                </button>
              ))}
            </div>
          );
        })}
      </div>
      {drag &&
        ghost.length > 0 &&
        createPortal(
          <div
            className="kl-ghost"
            aria-hidden="true"
            style={{ left: drag.x - width / 2, top: drag.y - 12, width }}
          >
            {ghost.map((id, i) => (
              <span
                className="kl-slot kl-stacked"
                key={id}
                style={{ "--card-position": i } as CSSProperties}
              >
                <Card id={id} />
              </span>
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
