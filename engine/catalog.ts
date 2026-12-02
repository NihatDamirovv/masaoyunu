import { games } from './source/lib/catalog';
import { gameModes } from './source/lib/game-modes';

type Mode = 'local' | 'bot' | 'solo';
const added: Record<string, Mode[]> = {
  domino:['local'], naval:['local','bot'], quiz:['local','bot'], vampire:['local','bot'],
  race:['local','bot'], 'okey-101':['local'],
};
const sizes: Record<string, Partial<Record<Mode, number[]>>> = {
  'okey-101':{local:[2]}, golf:{local:[2,3,4],bot:[2,3,4]}, estate:{local:[2,3,4],bot:[2,3,4]},
  domino:{bot:[2,3,4]}, ludo:{local:[2,3,4],bot:[2,3,4]},
  'who-am-i':{local:[2,3,4,5,6,7,8]}, quiz:{local:[2,3,4,5,6]},
  vampire:{local:[4,5,6,7,8,9,10],bot:[4,5,6,7,8,9,10]},
};
export const catalog = games.filter(game => game.available).map(game => {
  const levels = gameModes[game.id];
  const modes = (['local','bot','solo'] as const)
    .filter(mode => levels.some(item => item.id === mode) || added[game.id]?.includes(mode))
    .map(id => ({
      id, difficulty: id === 'bot' || (id === 'local' && ['race','okey-101'].includes(game.id)) ||
        levels.some(item => item.id === id && item.difficulty),
      counts: sizes[game.id]?.[id] ?? [id === 'solo' ? 1 : game.id === 'okey-101' ? 4 : 2],
    }));
  const playerLabels: Record<string,string> = {race:'1–2 nəfər',domino:'1–2 nəfər','okey-101':'1–2 nəfər'};
  return {...game,players:playerLabels[game.id] ?? game.players,modes};
});
