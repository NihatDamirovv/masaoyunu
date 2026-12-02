import { rememberCard, type Difficulty, type SeenCard } from "./bots";
export type MemoryMode = "solo" | "local" | "bot";
export type MemoryState = {
  mode: MemoryMode;
  difficulty: Difficulty;
  deck: number[];
  open: number[];
  matched: number[];
  turn: 0 | 1;
  scores: [number, number];
  attempts: number;
  seen: SeenCard[];
};
export function createMemory(
  mode: MemoryMode,
  difficulty: Difficulty,
  deck: number[] = [],
): MemoryState {
  return {
    mode,
    difficulty,
    deck,
    open: [],
    matched: [],
    turn: 0,
    scores: [0, 0],
    attempts: 0,
    seen: [],
  };
}
export type MemoryAction =
  | { type: "start"; deck: number[] }
  | { type: "flip"; index: number; actor: 0 | 1 }
  | { type: "resolve" };
export function memoryReducer(
  state: MemoryState,
  action: MemoryAction,
): MemoryState {
  if (action.type === "start")
    return createMemory(state.mode, state.difficulty, action.deck);
  if (action.type === "flip") {
    const i = action.index;
    if (
      !state.deck.length ||
      state.open.length === 2 ||
      action.actor !== state.turn ||
      !Number.isInteger(i) ||
      i < 0 ||
      i >= state.deck.length ||
      state.open.includes(i) ||
      state.matched.includes(i)
    )
      return state;
    return {
      ...state,
      open: [...state.open, i],
      attempts: state.attempts + (state.open.length === 1 ? 1 : 0),
      seen: rememberCard(
        state.seen,
        { index: i, value: state.deck[i] },
        state.difficulty,
      ),
    };
  }
  if (state.open.length !== 2) return state;
  const pair = state.deck[state.open[0]] === state.deck[state.open[1]],
    scores: [number, number] = [...state.scores];
  if (pair) scores[state.turn]++;
  return {
    ...state,
    open: [],
    matched: pair ? [...state.matched, ...state.open] : state.matched,
    scores,
    turn: pair || state.mode === "solo" ? state.turn : state.turn === 0 ? 1 : 0,
    seen: pair
      ? state.seen.filter((c) => !state.open.includes(c.index))
      : state.seen,
  };
}
