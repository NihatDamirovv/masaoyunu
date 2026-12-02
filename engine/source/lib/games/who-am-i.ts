export type WhoCategory = "all" | "animals" | "food" | "objects" | "jobs";
export const whoWords: {
  category: Exclude<WhoCategory, "all">;
  text: [string, string, string, string];
}[] = [
  ...(
    [
      ["Pişik", "Kedi", "Cat", "Кошка"],
      ["İt", "Köpek", "Dog", "Собака"],
      ["Fil", "Fil", "Elephant", "Слон"],
      ["Şir", "Aslan", "Lion", "Лев"],
      ["Zürafə", "Zürafa", "Giraffe", "Жираф"],
      ["Dovşan", "Tavşan", "Rabbit", "Кролик"],
      ["Pinqvin", "Penguen", "Penguin", "Пингвин"],
      ["Delfin", "Yunus", "Dolphin", "Дельфин"],
      ["Tısbağa", "Kaplumbağa", "Turtle", "Черепаха"],
      ["Kəpənək", "Kelebek", "Butterfly", "Бабочка"],
      ["Arı", "Arı", "Bee", "Пчела"],
      ["At", "At", "Horse", "Лошадь"],
    ] as [string, string, string, string][]
  ).map((text) => ({ category: "animals" as const, text })),
  ...(
    [
      ["Pizza", "Pizza", "Pizza", "Пицца"],
      ["Dondurma", "Dondurma", "Ice cream", "Мороженое"],
      ["Alma", "Elma", "Apple", "Яблоко"],
      ["Banan", "Muz", "Banana", "Банан"],
      ["Şokolad", "Çikolata", "Chocolate", "Шоколад"],
      ["Çörək", "Ekmek", "Bread", "Хлеб"],
      ["Pendir", "Peynir", "Cheese", "Сыр"],
      ["Qarpız", "Karpuz", "Watermelon", "Арбуз"],
      ["Limon", "Limon", "Lemon", "Лимон"],
      ["Şorba", "Çorba", "Soup", "Суп"],
      ["Makaron", "Makarna", "Pasta", "Макароны"],
      ["Tort", "Pasta", "Cake", "Торт"],
    ] as [string, string, string, string][]
  ).map((text) => ({ category: "food" as const, text })),
  ...(
    [
      ["Telefon", "Telefon", "Phone", "Телефон"],
      ["Kitab", "Kitap", "Book", "Книга"],
      ["Çətir", "Şemsiye", "Umbrella", "Зонт"],
      ["Saat", "Saat", "Clock", "Часы"],
      ["Açar", "Anahtar", "Key", "Ключ"],
      ["Eynək", "Gözlük", "Glasses", "Очки"],
      ["Velosiped", "Bisiklet", "Bicycle", "Велосипед"],
      ["Gitara", "Gitar", "Guitar", "Гитара"],
      ["Qələm", "Kalem", "Pen", "Ручка"],
      ["Güzgü", "Ayna", "Mirror", "Зеркало"],
      ["Çanta", "Çanta", "Bag", "Сумка"],
      ["Top", "Top", "Ball", "Мяч"],
    ] as [string, string, string, string][]
  ).map((text) => ({ category: "objects" as const, text })),
  ...(
    [
      ["Həkim", "Doktor", "Doctor", "Врач"],
      ["Müəllim", "Öğretmen", "Teacher", "Учитель"],
      ["Aşpaz", "Aşçı", "Chef", "Повар"],
      ["Pilot", "Pilot", "Pilot", "Пилот"],
      ["Yanğınsöndürən", "İtfaiyeci", "Firefighter", "Пожарный"],
      ["Polis", "Polis", "Police officer", "Полицейский"],
      ["Rəssam", "Ressam", "Painter", "Художник"],
      ["Müğənni", "Şarkıcı", "Singer", "Певец"],
      ["Futbolçu", "Futbolcu", "Footballer", "Футболист"],
      ["Bərbər", "Berber", "Hairdresser", "Парикмахер"],
      ["Bağban", "Bahçıvan", "Gardener", "Садовник"],
      ["Astronavt", "Astronot", "Astronaut", "Космонавт"],
    ] as [string, string, string, string][]
  ).map((text) => ({ category: "jobs" as const, text })),
];
export type WhoState = {
  names: string[];
  scores: number[];
  rounds: number;
  duration: number;
  category: WhoCategory;
  turn: number;
  phase: "ready" | "playing" | "turn_end" | "finished";
  deadline: number | null;
  word: number | null;
  last: number | null;
  deck: number[];
  correct: number;
  skipped: number;
};
export function newWho(
  names: unknown,
  rounds: unknown,
  duration: unknown,
  category: unknown,
): WhoState | null {
  if (
    !Array.isArray(names) ||
    names.length < 2 ||
    names.length > 8 ||
    names.some(
      (n) => typeof n !== "string" || !n.trim() || n.trim().length > 24,
    ) ||
    !Number.isInteger(rounds) ||
    Number(rounds) < 1 ||
    Number(rounds) > 5 ||
    ![30, 60, 90].includes(Number(duration)) ||
    typeof duration !== "number" ||
    typeof category !== "string" ||
    !["all", "animals", "food", "objects", "jobs"].includes(category)
  )
    return null;
  const clean = names.map((n) => (n as string).trim());
  if (new Set(clean.map((n) => n.toLowerCase())).size !== clean.length)
    return null;
  return {
    names: clean,
    scores: clean.map(() => 0),
    rounds: Number(rounds),
    duration,
    category: category as WhoCategory,
    turn: 0,
    phase: "ready",
    deadline: null,
    word: null,
    last: null,
    deck: [],
    correct: 0,
    skipped: 0,
  };
}
function draw(s: WhoState, random: () => number) {
  if (!s.deck.length) {
    s.deck = whoWords.flatMap((w, i) =>
      s.category === "all" || w.category === s.category ? [i] : [],
    );
    for (let i = s.deck.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [s.deck[i], s.deck[j]] = [s.deck[j], s.deck[i]];
    }
    if (s.deck.at(-1) === s.last)
      [s.deck[0], s.deck[s.deck.length - 1]] = [s.deck.at(-1)!, s.deck[0]];
  }
  s.word = s.deck.pop()!;
  s.last = s.word;
}
export function expireWho(s: WhoState, now: number): WhoState {
  if (s.phase !== "playing" || s.deadline === null || now < s.deadline)
    return s;
  return { ...s, phase: "turn_end", word: null, deadline: null };
}
export function moveWho(
  s: WhoState,
  action: "start" | "correct" | "skip" | "next",
  now: number,
  random = Math.random,
): WhoState | null {
  if (!Number.isFinite(now)) return null;
  const current = expireWho(s, now);
  if (current !== s) return current;
  const next: WhoState = {
    ...s,
    names: [...s.names],
    scores: [...s.scores],
    deck: [...s.deck],
  };
  if (action === "start" && s.phase === "ready") {
    next.phase = "playing";
    next.deadline = now + s.duration * 1000;
    draw(next, random);
  } else if (
    (action === "correct" || action === "skip") &&
    s.phase === "playing"
  ) {
    if (action === "correct") {
      next.scores[s.turn % s.names.length]++;
      next.correct++;
    } else next.skipped++;
    draw(next, random);
  } else if (action === "next" && s.phase === "turn_end") {
    next.turn++;
    next.phase = next.turn >= s.names.length * s.rounds ? "finished" : "ready";
    next.correct = 0;
    next.skipped = 0;
    next.word = null;
  } else return null;
  return next;
}
