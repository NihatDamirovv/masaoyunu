import type { CSSProperties, ReactNode } from "react";
import { memo } from "react";
import type { Game } from "@/lib/catalog";
import "./game-covers.css";
import { DominoFace } from "./domino-face";

type Kind = Game["artwork"];
const illustratedCovers: ReadonlySet<Kind> = new Set([
  "ten-seconds",
  "golf",
  "race",
  "estate",
  "daily-quiz",
  "reaction",
  "vampire",
]);
const covers: Record<
  Kind,
  { background: string; ink: string; accent: string }
> = {
  "2048": { background: "#f3c571", ink: "#3d1a18", accent: "#a64d1c" },
  memory: { background: "#e8b4d9", ink: "#441e4a", accent: "#9b2464" },
  xo: { background: "#bfdba5", ink: "#153c2c", accent: "#216a55" },
  connect: { background: "#addfed", ink: "#163852", accent: "#255cc7" },
  quiz: { background: "#dac8fb", ink: "#37254f", accent: "#6a39bf" },
  sudoku: { background: "#c1ebd4", ink: "#173f3a", accent: "#278173" },
  block: { background: "#253775", ink: "#fff4ef", accent: "#8d9fff" },
  hangman: { background: "#ecd6ad", ink: "#462c27", accent: "#8f492f" },
  sliding: { background: "#d6bafa", ink: "#3e2756", accent: "#734ac1" },
  naval: { background: "#17607b", ink: "#f2fbff", accent: "#a9ebf8" },
  checkers: { background: "#8b4039", ink: "#fff1dc", accent: "#ffb894" },
  chess: { background: "#ecbf8a", ink: "#362117", accent: "#955f31" },
  solitaire: { background: "#245c49", ink: "#fff8db", accent: "#a0e1b7" },
  domino: { background: "#12685b", ink: "#fff5da", accent: "#a3e7cb" },
  who: { background: "#f9c296", ink: "#4e2525", accent: "#9b4933" },
  mines: { background: "#b9c7d0", ink: "#21374d", accent: "#496c90" },
  lights: { background: "#27364e", ink: "#fff6bc", accent: "#f5cc66" },
  code: { background: "#213e38", ink: "#def8cf", accent: "#97e69c" },
  reversi: { background: "#bad78f", ink: "#243e24", accent: "#53773b" },
  okey: { background: "#126c79", ink: "#e6fbf7", accent: "#a3e2d9" },
  narde: { background: "#874c2e", ink: "#fff3d7", accent: "#ffb972" },
  ludo: { background: "#175845", ink: "#fff5db", accent: "#f5d18a" },
  vampire: { background: "#5a3159", ink: "#ffe4e8", accent: "#ebacc4" },
  reaction: { background: "#294d88", ink: "#eaf6ff", accent: "#8eebc7" },
  "ten-seconds": { background: "#1d505c", ink: "#f5fff9", accent: "#aae9cb" },
  race: { background: "#1c615e", ink: "#dbfff0", accent: "#9cefc5" },
  estate: { background: "#754b39", ink: "#fff0d2", accent: "#f5c781" },
  "daily-quiz": { background: "#295d48", ink: "#eefbd4", accent: "#b7eca5" },
  golf: { background: "#286c55", ink: "#eaf6c8", accent: "#f4c482" },
};
function Grid({
  values,
  columns = 4,
  children,
  variant = "",
}: {
  values: readonly (string | number)[];
  columns?: number;
  children?: (value: string | number, i: number) => ReactNode;
  variant?: string;
}) {
  return (
    <div
      className={`gc-grid ${variant}`}
      style={{ "--gc-columns": columns } as CSSProperties}
    >
      {values.map((value, i) => (
        <span key={i} data-value={value}>
          {children ? children(value, i) : value || ""}
        </span>
      ))}
    </div>
  );
}
function cards(cards: readonly string[], variant = "") {
  return (
    <div className={`gc-fan ${variant}`}>
      {cards.map((card, i) => (
        <span
          key={i}
          className={`gc-card ${card.startsWith("♥") || card.startsWith("♦") ? "gc-red" : ""}`}
        >
          {card}
        </span>
      ))}
    </div>
  );
}
function art(kind: Kind) {
  switch (kind) {
    case "2048":
      return (
        <Grid
          variant="gc-tiles"
          columns={3}
          values={[4, 8, 16, 32, 64, 128, 0, 256, 2048]}
        />
      );
    case "memory":
      return cards(["✦", "❀", "❀"], "gc-memory");
    case "xo":
      return (
        <Grid
          variant="gc-ox"
          columns={3}
          values={["X", "", "O", "", "X", "", "O", "", "X"]}
        />
      );
    case "connect":
      return (
        <Grid
          variant="gc-connect"
          columns={5}
          values={[0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 1, 2, 1, 0, 1, 2, 2, 1, 1]}
        >
          {() => ""}
        </Grid>
      );
    case "quiz":
      return cards(["✓", "?", "✦"], "gc-quiz");
    case "sudoku":
      return (
        <Grid
          variant="gc-paper"
          columns={4}
          values={[1, 0, 3, 0, 0, 3, 0, 1, 2, 0, 4, 0, 0, 4, 0, 2]}
        />
      );
    case "block":
      return (
        <Grid
          variant="gc-blocks"
          columns={5}
          values={[
            1, 1, 0, 0, 2, 1, 0, 0, 2, 2, 0, 0, 0, 0, 2, 3, 3, 3, 0, 4, 3, 3, 3,
            4, 4,
          ]}
        >
          {() => ""}
        </Grid>
      );
    case "hangman":
      return (
        <div className="gc-word">
          <span>✎</span>
          <b>A _ _ A</b>
        </div>
      );
    case "sliding":
      return (
        <div className="gc-slide-photo">
          {[1, 2, 3, 4, 5, 8, 7, 0, 6].map((piece, index) => (
            <span
              key={index}
              style={
                piece
                  ? {
                      backgroundPosition: `${((piece - 1) % 3) * 50}% ${Math.floor((piece - 1) / 3) * 50}%`,
                    }
                  : { backgroundImage: "none" }
              }
            />
          ))}
        </div>
      );
    case "naval":
      return (
        <Grid
          variant="gc-sea"
          columns={5}
          values={[
            0,
            0,
            0,
            0,
            "×",
            0,
            "▰",
            "═",
            "▰",
            0,
            0,
            0,
            0,
            0,
            0,
            "×",
            0,
            0,
            0,
            "✹",
            0,
            0,
            0,
            0,
            0,
          ]}
        />
      );
    case "checkers":
      return (
        <Grid
          variant="gc-board"
          values={[
            "",
            "●",
            "",
            "●",
            "●",
            "",
            "",
            "",
            0,
            "○",
            "",
            "○",
            "○",
            "",
            "○",
            "",
          ]}
        />
      );
    case "chess":
      return (
        <Grid
          variant="gc-board"
          values={[
            "♜",
            "♞",
            "♝",
            "♚",
            "♟",
            0,
            0,
            "♟",
            0,
            0,
            "♙",
            0,
            "♖",
            "♘",
            "♗",
            "♔",
          ]}
        />
      );
    case "solitaire":
      return cards(["♦A", "♣J", "♥K"], "gc-sol");
    case "domino":
      return (
        <div className="gc-domino-layout">
          {(
            [
              [3, 5, 1, 1, false, true],
              [5, 6, 1, 3, true, false],
              [6, 4, 3, 3, true, false],
              [1, 4, 5, 1, false, false],
              [4, 4, 5, 3, true, false],
              [4, 6, 5, 4, false, false],
              [6, 2, 5, 6, false, false],
              [2, 0, 5, 8, false, true],
            ] as const
          ).map(([a, b, row, column, vertical, gold]) => (
            <span
              key={`${row}-${column}`}
              className={`gc-real-domino ${vertical ? "gc-vertical-domino" : ""} ${gold ? "gc-gold-domino" : ""}`}
              style={{
                gridRow: `${row} / span ${vertical ? 2 : 1}`,
                gridColumn: `${column} / span ${vertical ? 1 : 2}`,
              }}
            >
              <DominoFace a={a} b={b} />
            </span>
          ))}
        </div>
      );
    case "who":
      return cards(["✦", "?", "✦"], "gc-who");
    case "mines":
      return (
        <Grid
          variant="gc-mine"
          values={[1, 2, "⚑", 0, 1, "✹", 2, 0, 0, 1, 2, 0, "⚑", 0, 1, 0]}
        />
      );
    case "lights":
      return (
        <Grid
          variant="gc-lights"
          values={[0, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]}
        >
          {() => ""}
        </Grid>
      );
    case "code":
      return (
        <div className="gc-code">
          <span>▣</span>
          <Grid columns={4} values={[2, 4, 0, 1]} />
        </div>
      );
    case "reversi":
      return (
        <Grid
          variant="gc-reversi"
          values={[0, 0, 0, 0, 0, 1, 2, 0, 0, 2, 1, 0, 0, 0, 1, 0]}
        >
          {() => ""}
        </Grid>
      );
    case "okey":
      return (
        <div className="gc-rack">
          <span>10</span>
          <span>11</span>
          <span>12</span>
          <span>★</span>
        </div>
      );
    case "ludo":
      return (
        <div className="gc-ludo">
          {[0, 1, 2, 3].map((color) => <span key={color}><i/><i/><i/><i/></span>)}
          <b>✦</b>
        </div>
      );
    case "narde":
      return (
        <div className="gc-narde">
          <div>
            {Array.from({ length: 12 }, (_, i) => (
              <span key={i} />
            ))}
          </div>
          <b>⚄</b>
          <b>⚁</b>
        </div>
      );
  }
}
export function coverColors(kind: Kind): CSSProperties {
  const { background, ink, accent } = covers[kind];
  return {
    "--cover-bg": background,
    "--cover-ink": ink,
    "--cover-accent": accent,
  } as CSSProperties;
}
export const GameCover = memo(function GameCover({ kind }: { kind: Kind }) {
  if (illustratedCovers.has(kind)) {
    return (
      <div className="gc-art gc-illustrated" aria-hidden="true">
        <img src={`./game-covers/${kind}.svg`} alt="" width={320} height={200} loading="lazy" />
      </div>
    );
  }
  return (
    <div className={`gc-art gc-art-${kind}`} aria-hidden="true">
      <div className="gc-scene">{art(kind)}</div>
    </div>
  );
});
