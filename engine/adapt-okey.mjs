import fs from 'node:fs';

const url = name => new URL('./source/' + name, import.meta.url);
const read = name => fs.readFileSync(url(name), 'utf8').replaceAll('\r','');
const save = (name, content) => fs.writeFileSync(url(name),content);
const replace = (contents, before, after) => {
  if (!contents.includes(before)) throw Error('Okey sync: missing ' + before);
  return contents.replace(before,after);
};

const engineName = 'lib/games/okey.ts';
let engine = read(engineName);
engine = replace(engine,'  hands: number[][];', '  hands: number[][];\n  localTurn?: 0 | 1;');
engine = replace(engine,'  random = Math.random,\n): OkeyState {','  random = Math.random,\n  friend = false,\n): OkeyState {');
engine = replace(engine,'    hands,\n    stock: deck,','    hands,\n    ...(friend ? { localTurn: 0 as const } : {}),\n    stock: deck,');
const start=engine.indexOf('  n.botActions = [];',engine.indexOf('export function moveOkey'));
const end=engine.indexOf('export function okeyView',start);
let moves=engine.slice(start,end);
moves=replace(moves,'  n.botActions = [];','  n.botActions = [];\n  const player = n.localTurn ?? 0;');
moves=moves.replaceAll('n.hands[0]','n.hands[player]').replaceAll('n.discards[0]','n.discards[player]')
  .replaceAll('n, 0','n, player').replace('            0,','            player,');
moves=replace(moves,'    for (let p = 1; p < 4 && n.outcome === "playing"; p++)\n      botTurn(n, p, random);',
  '    if (n.localTurn === 0) n.localTurn = 1;\n    else {\n      for (let p = n.localTurn === 1 ? 2 : 1; p < 4 && n.outcome === "playing"; p++)\n        botTurn(n, p, random);\n      if (n.localTurn === 1 && n.outcome === "playing") n.localTurn = 0;\n    }');
engine=engine.slice(0,start)+moves+engine.slice(end);
engine=replace(engine,'  const { hands, stock, ...publicState } = s;\n  return {',
  '  const { hands, stock, ...publicState } = s;\n  const player = s.localTurn ?? 0;\n  const rotate = <T,>(items: T[]) => [...items.slice(player), ...items.slice(0, player)];\n  return {');
engine=replace(engine,'    hand: [...hands[0]],\n    counts: hands.map((h) => h.length),',
  '    hand: [...hands[player]],\n    opened: rotate(s.opened),\n    discards: rotate(s.discards),\n    table: s.table.map(meld => ({...meld, owner:(meld.owner+4-player)%4})),\n    counts: rotate(hands).map((h) => h.length),');
engine=replace(engine,'{ revealed: hands.map((h) => [...h]) }','{ revealed: rotate(hands).map((h) => [...h]) }');
save(engineName,engine);

const session='components/use-table-session.ts';
save(session,replace(read(session),'game === "narde" && q.get("mode") === "local"','q.get("mode") === "local"'));

const view='components/okey.tsx';
let component=read(view);
for (const [before,after] of [
  ['import { GameVictory }','import { Pass } from "../../offline-games";\nimport { GameVictory }'],
  ['const create = (l: TableLevel) => newOkey(l);','const create = (l: TableLevel, friend: boolean) => newOkey(l, Math.random, friend);'],
  ['[rackOrder, setRackOrder] = useState<number[]>([]);','[rackOrder, setRackOrder] = useState<number[]>([]);\n  const [viewing,setViewing] = useState<number|null>(null);\n  const active = s?.localTurn ?? 0;\n  const names = a.friend ? ["Player 1","Player 2","Bot 1","Bot 2"] : ["Player 1","Bot 1","Bot 2","Bot 3"];\n  const name = (seat: number) => names[(active+seat)%4];'],
  ['if (await a.move(input)) clear();','if (await a.move(input)) {\n      clear();\n      if (a.friend && input.kind === "discard") setRackOrder([]);\n    }'],
  ['  return (\n    <section','  if (a.friend && s?.outcome === "playing" && viewing !== active)\n    return <Pass player={active} name={name(0)} onContinue={() => setViewing(active)}/>;\n  return (\n    <section'],
  ['{t(\n          "1 əl · 3 bot','{a.friend ? "2 oyunçu · 2 bot · 101 xal və ya 5 cüt" : t(\n          "1 əl · 3 bot'],
  ['<strong>Bot {p}</strong>','<strong>{name(p)}</strong>'],
  ['message={!a.busy && s?.outcome === "won" && t("Qalib gəldin!")}','message={!a.busy && s?.winner != null && (a.friend || s.outcome === "won") && (a.friend ? names[s.winner] + " qalib gəldi!" : t("Qalib gəldin!"))}'],
  ['            {a.busy\n              ? t("Botlar oynayır…")','            {a.friend && s.winner != null ? names[s.winner] + " qalib gəldi!" : a.busy\n              ? t("Botlar oynayır…")'],
  ['{s.winner ? \x60Bot \x24{s.winner}\x60 : ""}','{!a.friend && s.winner ? names[s.winner] : ""}'],
  ['{m.owner === 0 ? t("Sən") : \x60Bot \x24{m.owner}\x60}','{name(m.owner)}'],
  ['                  Bot {i + 1}','                  {name(i + 1)}'],
  ['          a.reset();','          a.reset();\n          setViewing(null);\n          setRackOrder([]);'],
]) component=replace(component,before,after);
save(view,component);
