import {
  raceCountdown,
  newDriver,
  onlineRaceLimit,
  type Driver,
  type Race,
} from "./coast-race";

export type OnlineRace = {
  remaining: number;
  elapsed: number;
  drivers: Driver[];
  finished: boolean;
};
export const raceOnlineDifficulty = "medium";
export function newOnlineRace(capacity: number): OnlineRace {
  return {
    remaining: raceCountdown,
    elapsed: 0,
    drivers: [0, 2, 0.66, 1.34].slice(0, capacity).map(newDriver),
    finished: false,
  };
}
export function raceHasEnded(state: OnlineRace) {
  return (
    state.elapsed >= onlineRaceLimit ||
    state.drivers.every((driver) => driver.finish !== null)
  );
}

export function raceFromRoom(
  state: OnlineRace,
  player: number,
  names: readonly string[],
): Race {
  return {
    ...state.drivers[player],
    color: player,
    name: names[player],
    rivals: state.drivers.flatMap((driver, index) =>
      player === index ? [] : [{ ...driver, color: index, name: names[index] }],
    ),
  };
}
