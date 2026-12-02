export type DailyQuestion = {
  prompt: string;
  options: string[];
  correct: number;
};
const calendar = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Baku",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const dayMs = 86_400_000;
const bank: DailyQuestion[] = [
  {
    prompt: "Günəş sistemində ən böyük planet hansıdır?",
    options: ["Mars", "Saturn", "Yupiter", "Venera"],
    correct: 2,
  },
  {
    prompt: "Bal arısı neçə ayaqlıdır?",
    options: ["4", "6", "8", "10"],
    correct: 1,
  },
  {
    prompt: "Ən böyük okean hansıdır?",
    options: [
      "Atlantik okeanı",
      "Hind okeanı",
      "Şimal Buzlu okeanı",
      "Sakit okean",
    ],
    correct: 3,
  },
  {
    prompt: "Bir tam dövrə neçə dərəcədir?",
    options: ["90°", "180°", "270°", "360°"],
    correct: 3,
  },
  {
    prompt: "İşıqforun hansı rəngi dayanmaq deməkdir?",
    options: ["Sarı", "Qırmızı", "Yaşıl", "Mavi"],
    correct: 1,
  },
  {
    prompt: "Hansı fiqurun üç tərəfi var?",
    options: ["Kvadrat", "Üçbucaq", "Dairə", "Altıbucaq"],
    correct: 1,
  },
  {
    prompt: "Hansı heyvan məməlidir?",
    options: ["Delfin", "Ahtapot", "Qurbağa", "Qartal"],
    correct: 0,
  },
  {
    prompt: "Bir bayt neçə bitdir?",
    options: ["4", "8", "16", "32"],
    correct: 1,
  },
  {
    prompt: "Ayın işığı əsasən haradan gəlir?",
    options: ["Yer", "Ulduzlar", "Günəş", "Ayın özü"],
    correct: 2,
  },
  {
    prompt: "Şahmat taxtasında neçə xana var?",
    options: ["32", "48", "64", "81"],
    correct: 2,
  },
  {
    prompt: "Pianoda bir oktavada neçə yarım ton var?",
    options: ["6", "8", "10", "12"],
    correct: 3,
  },
  {
    prompt: "Azərbaycanın paytaxtı hansıdır?",
    options: ["Şəki", "Bakı", "Lənkəran", "Gəncə"],
    correct: 1,
  },
  {
    prompt: "İnsan bədənində qanı hansı orqan dövr etdirir?",
    options: ["Ağciyər", "Mədə", "Ürək", "Böyrək"],
    correct: 2,
  },
  {
    prompt: "Bir kilometr neçə metrdir?",
    options: ["100", "1000", "10 000", "100 000"],
    correct: 1,
  },
  {
    prompt: "8 qolu olan dəniz heyvanı hansıdır?",
    options: ["Delfin", "Ahtapot", "Meduza", "Suiti"],
    correct: 1,
  },
  {
    prompt: "Bir həftədə neçə saat var?",
    options: ["144", "156", "168", "180"],
    correct: 2,
  },
  {
    prompt: "Suyun kimyəvi formulu hansıdır?",
    options: ["CO₂", "H₂O", "O₂", "NaCl"],
    correct: 1,
  },
  {
    prompt: "Dünyanın ən hündür zirvəsi hansıdır?",
    options: ["Everest", "Elbrus", "Kilimancaro", "Denali"],
    correct: 0,
  },
];

export function dailyKey(now = new Date()) {
  const parts = Object.fromEntries(
    calendar.formatToParts(now).map(({ type, value }) => [type, value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

function rotate(question: DailyQuestion, step: number): DailyQuestion {
  const offset = step % question.options.length;
  return {
    ...question,
    options: [
      ...question.options.slice(offset),
      ...question.options.slice(0, offset),
    ],
    correct:
      (question.correct + question.options.length - offset) %
      question.options.length,
  };
}

export function dailyQuestions(key: string): DailyQuestion[] {
  const day = Math.floor(Date.parse(key + "T00:00:00Z") / dayMs);
  const start = day % bank.length;
  const a = 3 + (day % 17),
    b = 2 + (day % 7);
  return [
    rotate(
      {
        prompt: `${a} × ${b} = ?`,
        options: [a * b, a * b + 1, a * (b + 1), a * b - a].map(String),
        correct: 0,
      },
      day,
    ),
    ...[0, 5, 10, 15].map((offset) =>
      rotate(bank[(start + offset) % bank.length], day + offset),
    ),
  ];
}
