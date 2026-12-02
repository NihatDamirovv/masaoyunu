"use client";
import { useEffect, useRef, useState } from "react";
import {
  Building2,
  Dices,
  Flag,
  Landmark,
  Newspaper,
  Trees,
} from "lucide-react";
import {
  canImproveEstate,
  estateBoard,
  estateCost,
  estateNew,
  estatePoint,
  estateRent,
  estateRounds,
  estateWorth,
  moveEstate,
} from "@/lib/games/estate";
import { gameSound } from "@/lib/game-sound";
import { vibrateGame } from "@/lib/game-vibration";
import { usePreferences } from "./preferences";
import { GameVictory } from "./game-victory";
import "./new-games.css";

const colors = ["#2868b0", "#c64841", "#148259", "#963d80"];
const districts = [
  "#b75b61",
  "#279a9c",
  "#8680bc",
  "#d69738",
  "#3b8d5b",
  "#467db5",
];
const dicePips = [
  [],
  [4],
  [0, 8],
  [0, 4, 8],
  [0, 2, 6, 8],
  [0, 2, 4, 6, 8],
  [0, 2, 3, 5, 6, 8],
];
const drawDice = (): [number, number] => [
  1 + Math.floor(Math.random() * 6),
  1 + Math.floor(Math.random() * 6),
];

export function EstateGame({
  local,
  difficulty,
  players,
}: {
  local: boolean;
  difficulty: string;
  players: number;
}) {
  const { t, preferences, reduceMotion } = usePreferences();
  const [state, setState] = useState(() => estateNew(players));
  const [selected, setSelected] = useState<number | null>(null);
  const [flight, setFlight] = useState<{
    step: number;
    dice: [number, number];
  } | null>(null);
  const animation = useRef<ReturnType<typeof setInterval> | undefined>(
    undefined,
  );
  const rolling = useRef(false);
  useEffect(() => () => clearInterval(animation.current), []);
  const turn = state.players[state.turn];
  const bot = !local && state.turn !== 0;
  const name = (index: number) =>
    local
      ? "Player " + (index + 1)
      : index
        ? t("Bot {0}", [index])
        : t("Sən");
  const coin = (amount: number) => `${amount} ₼`;
  const tileIndex = selected ?? turn.position;
  const tile = estateBoard[tileIndex];
  const deed = state.deeds[tileIndex];

  function roll() {
    if (rolling.current || state.phase !== "roll") return;
    const dice = drawDice();
    const news = Math.floor(Math.random() * 4);
    rolling.current = true;
    gameSound("estate", "move", preferences.volume);
    vibrateGame(preferences.vibration, "dice");
    let step = 0;
    const total = dice[0] + dice[1];
    function land() {
      rolling.current = false;
      setFlight(null);
      setSelected((turn.position + total) % estateBoard.length);
      setState((previous) =>
        moveEstate(previous, { kind: "roll", dice, news }),
      );
    }
    if (reduceMotion) {
      land();
      return;
    }
    setFlight({ step, dice: drawDice() });
    animation.current = setInterval(() => {
      step++;
      if (step <= 3) setFlight({ step: 0, dice: drawDice() });
      else if (step - 3 < total) setFlight({ step: step - 3, dice });
      else {
        clearInterval(animation.current);
        land();
      }
    }, 69);
  }
  const position = flight
    ? (turn.position + flight.step) % estateBoard.length
    : turn.position;
  useEffect(() => {
    if (!bot || state.phase === "finished" || flight) return;
    const timer = setTimeout(() => {
      if (state.phase === "roll") roll();
      else if (state.phase === "offer") {
        const price = estateBoard[turn.position];
        const reserve =
          difficulty === "hard" ? 95 : difficulty === "medium" ? 145 : 210;
        const buy = price.kind === "deed" && turn.cash - price.price >= reserve;
        setState((previous) =>
          moveEstate(previous, { kind: buy ? "buy" : "pass" }),
        );
      } else {
        const improvement = estateBoard.findIndex(
          (_, index) =>
            canImproveEstate(state, index) &&
            turn.cash - estateCost(index) >= 170,
        );
        setState((previous) =>
          improvement < 0
            ? moveEstate(previous, { kind: "pass" })
            : moveEstate(
                moveEstate(previous, { kind: "improve", tile: improvement }),
                { kind: "pass" },
              ),
        );
      }
    }, 465);
    return () => clearTimeout(timer);
  }, [bot, state, flight, difficulty, reduceMotion]);

  const finished = state.phase === "finished";
  const result =
    state.winners.length === 1
      ? t("{0} qalib gəldi!", [name(state.winners[0])])
      : t("Heç-heçə");
  const dice = flight?.dice ?? state.dice;
  const status = finished ? result : t("{0} oynayır", [name(state.turn)]);
  return (
    <section className="estate-page">
      <GameVictory
        message={finished && (local || state.winners.includes(0)) && result}
      />
      <div className="estate-layout">
        <div className="estate-board" aria-label={t("Əmlak taxtası")}>
          <div className="estate-center">
            <Building2 size={48} strokeWidth={1.2} aria-hidden="true" />
            <h1>{t("Əmlak kralı")}</h1>
            <div className="estate-dice" aria-label={dice?.join(", ")}>
              {(dice ?? [1, 1]).map((die, index) => (
                <div className="estate-die" key={index} aria-hidden="true">
                  {Array.from({ length: 9 }, (_, pip) => (
                    <i
                      key={pip}
                      data-on={dicePips[die].includes(pip) || undefined}
                    />
                  ))}
                </div>
              ))}
            </div>
            <span>
              {t("Raund {0}", [
                Math.min(estateRounds, Math.floor(state.turns / players) + 1),
              ])}
              /{estateRounds}
            </span>
            <button
              className="button button-primary"
              type="button"
              disabled={bot || !!flight || state.phase !== "roll"}
              onClick={roll}
            >
              <Dices size={17} /> {t("Zər at")}
            </button>
          </div>
          {estateBoard.map((space, index) => {
            const [row, column] = estatePoint(index);
            const owned = state.deeds[index];
            const occupants = state.players.flatMap((person, id) =>
              person.active &&
              (id === state.turn ? position : person.position) === index
                ? [id]
                : [],
            );
            const Icon =
              space.kind === "news"
                ? Newspaper
                : space.kind === "park"
                  ? Trees
                  : space.kind === "start"
                    ? Flag
                    : space.kind === "deed"
                      ? Building2
                      : Landmark;
            return (
              <button
                key={index}
                type="button"
                className="estate-tile"
                data-kind={space.kind}
                data-selected={index === tileIndex || undefined}
                style={{
                  gridArea: `${row} / ${column}`,
                  borderTopColor:
                    space.kind === "deed"
                      ? districts[space.district]
                      : undefined,
                }}
                aria-label={t(space.name)}
                onClick={() => setSelected(index)}
              >
                <Icon size={14} aria-hidden="true" />
                <small>{t(space.name)}</small>
                {space.kind === "deed" && (
                  <span style={owned ? { color: colors[owned.owner] } : undefined}>
                    {owned ? "◆".repeat(owned.level + 1) : coin(space.price)}
                  </span>
                )}
                <span className="estate-tokens" aria-hidden="true">
                  {occupants.map((id) => (
                    <i key={id} style={{ background: colors[id] }} />
                  ))}
                </span>
              </button>
            );
          })}
        </div>
        <aside className="estate-side">
          <h2 role="status">{status}</h2>
          <ul className="estate-players">
            {state.players.map((player, index) => (
              <li
                key={index}
                data-current={(!finished && index === state.turn) || undefined}
              >
                <i style={{ background: colors[index] }} aria-hidden="true" />
                <div>
                  <b>{name(index)}</b>
                  <small>
                    {player.active
                      ? t("Sərvət {0}", [coin(estateWorth(state, index))])
                      : t("Müflis")}
                  </small>
                </div>
                <strong>{coin(player.cash)}</strong>
              </li>
            ))}
          </ul>
          <div className="estate-deed">
            <h3>{t(tile.name)}</h3>
            {tile.kind === "deed" && (
              <p>
                {deed
                  ? t("{0} · İcarə {1}", [
                      name(deed.owner),
                      coin(estateRent(state, tileIndex)),
                    ])
                  : t("Qiymət {0} · İcarə {1}", [
                      coin(tile.price),
                      coin(tile.rent),
                    ])}
              </p>
            )}
            {!finished && state.message && (
              <p role="status">{t(state.message.key, state.message.args)}</p>
            )}
            <div className="estate-actions">
              {!bot && !flight && state.phase === "offer" && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() =>
                    setState((previous) =>
                      moveEstate(previous, { kind: "buy" }),
                    )
                  }
                >
                  {t("{0} al", [t(estateBoard[turn.position].name)])}
                </button>
              )}
              {!bot && !flight && canImproveEstate(state, tileIndex) && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() =>
                    setState((previous) =>
                      moveEstate(previous, {
                        kind: "improve",
                        tile: tileIndex,
                      }),
                    )
                  }
                >
                  {t("Tik · {0}", [coin(estateCost(tileIndex))])}
                </button>
              )}
              {!bot &&
                !flight &&
                (state.phase === "offer" || state.phase === "finish-turn") && (
                  <button
                    type="button"
                    className="button button-light"
                    onClick={() => {
                      setSelected(null);
                      setState((previous) =>
                        moveEstate(previous, { kind: "pass" }),
                      );
                    }}
                  >
                    {t("Növbəni ötür")}
                  </button>
                )}
              {finished && (
                <button
                  type="button"
                  className="button button-primary"
                  onClick={() => {
                    setSelected(null);
                    setState(estateNew(players));
                  }}
                >
                  {t("Yenidən")}
                </button>
              )}
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
