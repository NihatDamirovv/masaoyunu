export type WordLanguage = "az" | "tr" | "en" | "ru";
export type WordDifficulty = "easy" | "medium" | "hard";
export const alphabets: Record<WordLanguage, string> = {
  az: "ABCÇDEƏFGĞHXIİJKQLMNOÖPRSŞTUÜVYZ",
  tr: "ABCÇDEFGĞHIİJKLMNOÖPRSŞTUÜVYZ",
  en: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  ru: "АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ",
};
export const wordBanks: Record<
  WordLanguage,
  Record<WordDifficulty, string[]>
> = {
  az: {
    easy: [
      "ALMA",
      "MASA",
      "QAPI",
      "KİTAB",
      "QƏLƏM",
      "GÜNƏŞ",
      "DƏNİZ",
      "ÇİÇƏK",
      "ÇÖRƏK",
      "BALIQ",
      "BULUD",
      "ARMUD",
    ],
    medium: [
      "MƏKTƏB",
      "PƏNCƏRƏ",
      "DOSTLUQ",
      "MƏTBƏX",
      "OYUNÇU",
      "YAĞMUR",
      "TORPAQ",
      "YARPAQ",
      "QARDAŞ",
      "SƏHƏR",
      "BAĞÇA",
      "FINDIQ",
    ],
    hard: [
      "MÜSTƏQİLLİK",
      "KİTABXANA",
      "MÜƏYYƏNLİK",
      "ÇƏTİRLİK",
      "QƏHRƏMANLIQ",
      "OYUNCAQLAR",
      "TƏBİƏTŞÜNAS",
      "TƏYYARƏÇİ",
      "XƏBƏRLƏŞMƏ",
      "AZƏRBAYCAN",
      "MƏDƏNİYYƏT",
      "SƏYAHƏTÇİ",
    ],
  },
  tr: {
    easy: [
      "ELMA",
      "MASA",
      "KAPI",
      "KİTAP",
      "KALEM",
      "GÜNEŞ",
      "DENİZ",
      "ÇİÇEK",
      "EKMEK",
      "BALIK",
      "BULUT",
      "ARMUT",
    ],
    medium: [
      "PENCERE",
      "ARKADAŞ",
      "MUTFAK",
      "OYUNCU",
      "YAĞMUR",
      "TOPRAK",
      "YAPRAK",
      "KARDEŞ",
      "BAHÇE",
      "FINDIK",
      "ÇANTACI",
      "KAHVALTI",
    ],
    hard: [
      "BAĞIMSIZLIK",
      "KÜTÜPHANE",
      "GÖZLEMCİLİK",
      "ÖZGÜRLÜK",
      "OYUNCAKLAR",
      "GÖKYÜZÜ",
      "ÖĞRETMEN",
      "BİSİKLET",
      "KAPLUMBAĞA",
      "GÖKKUŞAĞI",
      "YOLCULUK",
      "ÇİKOLATA",
    ],
  },
  en: {
    easy: [
      "APPLE",
      "TABLE",
      "DOOR",
      "BOOK",
      "PEN",
      "SUN",
      "SEA",
      "BREAD",
      "FISH",
      "CLOUD",
      "PEAR",
      "CHAIR",
    ],
    medium: [
      "WINDOW",
      "FRIEND",
      "KITCHEN",
      "PLAYER",
      "GARDEN",
      "FOREST",
      "FLOWER",
      "ORANGE",
      "BANANA",
      "SCHOOL",
      "FAMILY",
      "PLANET",
    ],
    hard: [
      "LABYRINTH",
      "LIBRARY",
      "QUICKSILVER",
      "XYLOPHONE",
      "UMBRELLA",
      "BICYCLE",
      "BUTTERFLY",
      "CHOCOLATE",
      "ADVENTURE",
      "MOUNTAIN",
      "ELEPHANT",
      "RAINBOW",
    ],
  },
  ru: {
    easy: [
      "ЯБЛОКО",
      "СТОЛ",
      "ДВЕРЬ",
      "КНИГА",
      "РУЧКА",
      "МОРЕ",
      "ХЛЕБ",
      "РЫБА",
      "ГРУША",
      "СТУЛ",
      "ДОМ",
      "КОТ",
    ],
    medium: [
      "ДРУЖБА",
      "ИГРОК",
      "САДИК",
      "ЛЕСНОЙ",
      "ЦВЕТОК",
      "АПЕЛЬСИН",
      "БАНАН",
      "ШКОЛА",
      "СЕМЬЯ",
      "ПЛАНЕТА",
      "ОБЛАКО",
      "СОЛНЦЕ",
    ],
    hard: [
      "ПУТЕШЕСТВЕННИК",
      "БИБЛИОТЕКА",
      "ВООБРАЖЕНИЕ",
      "МОРОЖЕНОЕ",
      "ВЕЛОСИПЕД",
      "БАБОЧКА",
      "ШОКОЛАД",
      "ПРИКЛЮЧЕНИЕ",
      "ЧЕРЕПАХА",
      "ПУТЕШЕСТВИЕ",
      "КРОКОДИЛ",
      "РАДУГА",
    ],
  },
};
export type HangState = {
  word: string;
  language: WordLanguage;
  difficulty: WordDifficulty;
  guessed: string[];
  score: number;
  round: "playing" | "won" | "lost";
  outcome: "playing" | "won" | "lost";
  seen: string[];
};
export type HangView = Omit<HangState, "word" | "seen"> & {
  mask: string[];
  word?: string;
  mistakes: number;
  maxMistakes: number;
};
export const maxMistakes = (d: WordDifficulty) =>
  ({ easy: 6, medium: 5, hard: 4 })[d];
export function newHang(
  language: WordLanguage = "az",
  difficulty: WordDifficulty = "easy",
  random = Math.random,
): HangState {
  const words = wordBanks[language][difficulty];
  return {
    word: words[Math.floor(random() * words.length)],
    language,
    difficulty,
    guessed: [],
    score: 0,
    round: "playing",
    outcome: "playing",
    seen: [],
  };
}
export function hangView(s: HangState): HangView {
  return {
    language: s.language,
    difficulty: s.difficulty,
    guessed: s.guessed,
    score: s.score,
    round: s.round,
    outcome: s.outcome,
    mask: [...s.word].map((c) => (s.guessed.includes(c) ? c : "_")),
    ...(s.round !== "playing" ? { word: s.word } : {}),
    mistakes: s.guessed.filter((c) => !s.word.includes(c)).length,
    maxMistakes: maxMistakes(s.difficulty),
  };
}
export function guessHang(s: HangState, value: unknown): HangState | null {
  if (
    s.round !== "playing" ||
    s.outcome !== "playing" ||
    typeof value !== "string"
  )
    return null;
  const letter = value.normalize("NFC").toLocaleUpperCase(s.language);
  if (
    [...letter].length !== 1 ||
    !alphabets[s.language].includes(letter) ||
    s.guessed.includes(letter)
  )
    return null;
  const guessed = [...s.guessed, letter],
    won = [...s.word].every((c) => guessed.includes(c)),
    lost =
      guessed.filter((c) => !s.word.includes(c)).length >=
      maxMistakes(s.difficulty);
  return {
    ...s,
    guessed,
    round: won ? "won" : lost ? "lost" : "playing",
    outcome: lost ? "lost" : "playing",
    score: s.score + (won ? 100 : 0),
  };
}
export function nextHang(s: HangState, random = Math.random): HangState | null {
  if (s.round !== "won" || s.outcome !== "playing") return null;
  const seen = [...s.seen, s.word],
    words = wordBanks[s.language][s.difficulty].filter(
      (w) => !seen.includes(w),
    );
  return {
    ...newHang(s.language, s.difficulty, random),
    word: words.length
      ? words[Math.floor(random() * words.length)]
      : (() => {
          const remaining = wordBanks[s.language][s.difficulty].filter(
            (w) => w !== s.word,
          );
          return remaining[Math.floor(random() * remaining.length)];
        })(),
    seen: words.length ? seen : [],
    score: s.score,
  };
}
