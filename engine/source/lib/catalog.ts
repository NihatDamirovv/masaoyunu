export type Category = "all" | "friends" | "logic" | "solo";
export interface Game {
  id: string;
  name: string;
  description: string;
  players: string;
  duration: string;
  categories: Category[];
  available: boolean;
  artwork:
    | "xo"
    | "2048"
    | "memory"
    | "connect"
    | "quiz"
    | "sudoku"
    | "block"
    | "hangman"
    | "sliding"
    | "naval"
    | "ludo"
    | "vampire"
    | "reaction"
    | "ten-seconds"
    | "estate" | "race" | "daily-quiz"
    | "golf"
    | "checkers" | "chess" | "solitaire" | "domino" | "who" | "mines" | "lights" | "code" | "reversi" | "okey" | "narde";
}

export const games: Game[] = [
  { id: "ten-seconds", name: "10 saniyə", description: "Saniyəölçəni 10,00 saniyədə saxla.", players: "1 nəfər", duration: "10 san", categories: ["solo"], available: true, artwork: "ten-seconds" },
  { id: "golf", name: "Mini-qolf", description: "Topu geri çək və 12 dəliyi ən az zərbə ilə bitir.", players: "1–4 nəfər", duration: "5–15 dəq", categories: ["friends", "solo"], available: true, artwork: "golf" },
  { id: "race", name: "Sahil yarışı", description: "Maneələrdən yayın və finişə birinci çat.", players: "1–4 nəfər", duration: "1 dəq", categories: ["solo", "friends"], available: true, artwork: "race" },
  { id: "estate", name: "Əmlak kralı", description: "Şəhəri dolaş, əmlak al, bina tik və icarə topla.", players: "1–4 nəfər", duration: "10–25 dəq", categories: ["solo", "friends", "logic"], available: true, artwork: "estate" },
  { id: "daily-quiz", name: "Günün testi", description: "Hər gün beş yeni sual və paylaşa biləcəyin nəticə.", players: "1 nəfər", duration: "1–3 dəq", categories: ["solo", "logic"], available: true, artwork: "daily-quiz" },
  {
    id: "reaction",
    name: "Reaksiya testi",
    description: "Yaşıl siqnala toxun və reaksiya vaxtını ölç.",
    players: "1 nəfər",
    duration: "1 dəq",
    categories: ["solo"],
    available: true,
    artwork: "reaction",
  },
  {
    id: "vampire",
    name: "Vampir–Kəndli",
    description: "Gizli rolunu oyna, müzakirə et və vampirləri tap.",
    players: "4–10 nəfər",
    duration: "5–15 dəq",
    categories: ["friends", "logic"],
    available: true,
    artwork: "vampire",
  },
  {
    id: "ludo",
    name: "Ludo",
    description: "Zər at, daşlarını dövrə vurub mərkəzə çatdır.",
    players: "2–4 nəfər",
    duration: "10–25 dəq",
    categories: ["friends", "logic", "solo"],
    available: true,
    artwork: "ludo",
  },
{id:"okey-101",name:"Okey 101",description:"Perlərini aç, daşlarını bitir və üç botu qabaqla.",players:"1 nəfər",duration:"10–20 dəq",categories:["logic","solo"],available:true,artwork:"okey"},
{id:"narde",name:"Uzun nərd",description:"Zər at, daşlarını evə çatdır və birinci çıxar.",players:"1–2 nəfər",duration:"10–20 dəq",categories:["logic","solo","friends"],available:true,artwork:"narde"},
{id:"reversi",name:"Reversi",description:"Daşları çevir, taxtada üstünlük qazan.",players:"1–2 nəfər",duration:"5–15 dəq",categories:["logic","friends","solo"],available:true,artwork:"reversi"},
{id:"mines",name:"Mina axtarışı",description:"Minalardan yayın, təhlükəsiz xanaları aç.",players:"1 nəfər",duration:"3–10 dəq",categories:["logic","solo"],available:true,artwork:"mines"},
{id:"lights",name:"İşıqları söndür",description:"Qonşu işıqları dəyiş, taxtanı tam söndür.",players:"1 nəfər",duration:"3–10 dəq",categories:["logic","solo"],available:true,artwork:"lights"},
{id:"code-breaker",name:"Şifrəni tap",description:"İpuclarını oxu, gizli rəqəmləri tap.",players:"1 nəfər",duration:"3–10 dəq",categories:["logic","solo"],available:true,artwork:"code"},
{id:"who-am-i",name:"Mən kiməm?",description:"Dostların izah etsin, sən gizli sözü tap.",players:"2–8 nəfər",duration:"5–20 dəq",categories:["friends"],available:true,artwork:"who"},
{id:"domino",name:"Domino",description:"Uyğun daşları birləşdir, əlini birinci bitir.",players:"1 nəfər",duration:"3–10 dəq",categories:["logic","solo"],available:true,artwork:"domino"},
{id:"solitaire",name:"Solitaire",description:"Kartları sırala, dörd yığını tamamla.",players:"1 nəfər",duration:"5–20 dəq",categories:["logic","solo"],available:true,artwork:"solitaire"},
{id:"chess",name:"Şahmat",description:"Fiqurları hərəkət etdir, rəqib şahını mat et.",players:"1–2 nəfər",duration:"5–15 dəq",categories:["logic","friends","solo"],available:true,artwork:"chess"},
  {
    id: "checkers",
    name: "Dama",
    description: "Diaqonal gedişlər et, rəqibin daşlarını vur.",
    players: "1–2 nəfər",
    duration: "5–15 dəq",
    categories: ["logic", "friends", "solo"],
    available: true,
    artwork: "checkers",
  },
  {
    id: "naval",
    name: "Dəniz döyüşü",
    description: "Donanmanı yerləşdir və rəqibin gəmilərini tap.",
    players: "1–2 nəfər",
    duration: "5–10 dəq",
    categories: ["logic", "friends", "solo"],
    available: true,
    artwork: "naval",
  },
  {
    id: "sliding-puzzle",
    name: "Sürüşdürmə pazlı",
    description: "Parçaları sürüşdür, şəkli tamamla.",
    players: "1 nəfər",
    duration: "3–15 dəq",
    categories: ["logic", "solo"],
    available: true,
    artwork: "sliding",
  },
  {
    id: "hangman",
    name: "Adam Asmaca",
    description: "Hərfləri seç, gizli sözü tap.",
    players: "1 nəfər",
    duration: "3–10 dəq",
    categories: ["logic", "solo"],
    available: true,
    artwork: "hangman",
  },
  {
    id: "block-master",
    name: "Block Master",
    description: "Blokları yerləşdir, sətirləri təmizlə və xal topla.",
    players: "1 nəfər",
    duration: "5–15 dəq",
    categories: ["logic", "solo"],
    available: true,
    artwork: "block",
  },
  {
    id: "xo",
    name: "XO",
    description: "Üç işarə, bir qalib. İlk gediş səndən!",
    players: "2 nəfər",
    duration: "1–3 dəq",
    categories: ["friends", "logic"],
    available: true,
    artwork: "xo",
  },
  {
    id: "2048",
    name: "2048",
    description: "Rəqəmləri birləşdir, öz rekordunu yenilə.",
    players: "1 nəfər",
    duration: "5–10 dəq",
    categories: ["logic", "solo"],
    available: true,
    artwork: "2048",
  },
  {
    id: "memory",
    name: "Yaddaş kartları",
    description: "Cütləri tap. Yaddaşını oyuna gətir.",
    players: "1–2 nəfər",
    duration: "3–5 dəq",
    categories: ["logic", "solo", "friends"],
    available: true,
    artwork: "memory",
  },
  {
    id: "connect-4",
    name: "Connect 4",
    description: "Dördünü sırala, bir addım öndə ol.",
    players: "2 nəfər",
    duration: "3–5 dəq",
    categories: ["friends", "logic"],
    available: true,
    artwork: "connect",
  },
  {
    id: "quiz",
    name: "Bilgi savaşı",
    description: "Dostlar arasında ən çox kim bilir?",
    players: "2–6 nəfər",
    duration: "5–10 dəq",
    categories: ["friends"],
    available: true,
    artwork: "quiz",
  },
  {
    id: "sudoku",
    name: "Sudoku",
    description: "Bir az sakitlik, bir az məntiq.",
    players: "1 nəfər",
    duration: "5–15 dəq",
    categories: ["logic", "solo"],
    available: true,
    artwork: "sudoku",
  },
];

export const categories: { id: Category; label: string }[] = [
  { id: "all", label: "Bütün oyunlar" },
  { id: "friends", label: "Dostlarla" },
  { id: "logic", label: "Məntiq" },
  { id: "solo", label: "Tək oyunçu" },
];
