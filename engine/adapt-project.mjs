import fs from 'node:fs';
const locate = file => new URL('./source/' + file, import.meta.url);
function patch(file, pairs) {
  const url=locate(file);
  let source=fs.readFileSync(url,'utf8').replaceAll(String.fromCharCode(13),'');
  for (const [before,after] of pairs) {
    if (!source.includes(before)) throw Error(file + ': missing ' + before);
    source=source.replace(before,after);
  }
  fs.writeFileSync(url,source);
}

patch('lib/vampire-game.ts', [['import { randomInt } from "node:crypto";','const randomInt = (limit: number) => Math.floor(Math.random() * limit);']]);
patch('components/xo-game.tsx', [[
  'names[mark].trim() || (bot ? t("Sən") : t("{0} oyunçusu", [mark]))',
  'names[mark].trim() || (mark === "X" ? "Player 1" : "Player 2")'
]]);
patch('components/connect-game.tsx', [['const names = { green: "Yaşıl", gold: "Sarı" };','const names = { green: "Player 1", gold: "Player 2" };'],
  ['bot ? t(disc === "gold" ? "Bot" : "Sən") : t(names[disc])','bot && disc === "gold" ? t("Bot") : names[disc]']]);
patch('components/estate-game.tsx', [['["#c64841", "#2868b0", "#148259", "#963d80"]','["#2868b0", "#c64841", "#148259", "#963d80"]']]);
patch('components/coast-race.tsx', [
  ['  remote,\n}: {\n  difficulty: string;','  remote,\n  onComplete,\n}: {\n  difficulty: string;\n  onComplete?: (seconds: number) => void;'],
  ['if (state.finish !== null && !online && status === "racing")\n        setStatus("finished");','if (state.finish !== null && !online && status === "racing") {\n        setStatus("finished");\n        onComplete?.(state.finish);\n      }'],
]);
patch('components/daily-quiz.tsx', [
  ['import { currentPlayHref } from "@/lib/play-routing";\n',''],
  ['    const url = new URL(currentPlayHref("/oyna/daily-quiz"), location.href).href;\n',''],
  ['navigator.share({ text, url })','navigator.share({ text })'],
  ['text + "\\n" + url','text'],
  ['text + "\\n" + url','text'],
]);
patch('components/domino-table.tsx', [
  ['import { currentPlayHref }','import { Pass } from "../../offline-games";\nimport { currentPlayHref }'],
  ['  difficulty,\n}: {','  difficulty,\n  local = false,\n}: {\n  local?: boolean;'],
  ['  useEffect(() => {\n    setState(newMatch(variant, count));','  const [viewing, setViewing] = useState<number | null>(null);\n  useEffect(() => {\n    setState(newMatch(variant, count));'],
  ['setState((s) => (s ? matchMove(s, 0, input) || s : s));','setState((s) => (s ? matchMove(s, local ? s.turn : 0, input) || s : s));'],
  ['if (!state || state.phase !== "play" || state.turn === 0) return;','if (local || !state || state.phase !== "play" || state.turn === 0) return;'],
  ['}, [state, difficulty]);','}, [state, difficulty, local]);'],
  ['  return (\n    <DominoBoard\n      view={matchView(state, 0)}\n      names={state.hands.map((_, i) => (i === 0 ? t("Sən") : \x60Bot \x24{i}\x60))}',
   '  const seat = local ? state.turn : 0;\n  if (local && viewing !== seat && state.phase === "play") return <Pass player={seat} name={"Player " + (seat + 1)} onContinue={() => setViewing(seat)} />;\n  return (\n    <DominoBoard key={seat}\n      view={matchView(state, seat)}\n      names={state.hands.map((_, i) => (local || i === 0 ? "Player " + (i + 1) : "Bot " + i))}'],
]);
