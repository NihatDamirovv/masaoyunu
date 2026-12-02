import { useEffect, useState, type CSSProperties } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/poppins/latin-ext-400.css';
import '@fontsource/poppins/latin-ext-500.css';
import '@fontsource/poppins/latin-ext-600.css';
import '@fontsource/poppins/latin-ext-700.css';
import '@fontsource/poppins/latin-400.css';
import '@fontsource/poppins/latin-500.css';
import '@fontsource/poppins/latin-600.css';
import '@fontsource/poppins/latin-700.css';
import './source/app/globals.css';
import './source/components/classic-games.css';
import './source/components/game-polish.css';
import './source/components/game-play-theme.css';
import './source/components/table-interactions.css';
import './source/components/vampire.css';
import './mobile.css';
import './mobile-seat-colors.css';

import { catalog } from './catalog';
import { leave } from './offline-bridge';
import { coverColors, GameCover } from './source/components/game-cover';
import { gameplayColors } from './source/lib/game-palette';
import { PreferencesProvider, usePreferences } from './source/components/preferences';
import { GameFeedback } from './source/components/game-feedback';
import { GameHelp } from './source/components/game-help';
import { XoGame } from './source/components/xo-game';
import { SoloGame } from './source/components/solo-games';
import { MemoryGame } from './source/components/memory-game';
import { ConnectGame } from './source/components/connect-game';
import { Sudoku } from './source/components/sudoku';
import { BlockMaster } from './source/components/block-master';
import { Hangman } from './source/components/hangman';
import { SlidingPuzzle } from './source/components/sliding-puzzle';
import { Naval } from './source/components/naval';
import { Checkers } from './source/components/checkers';
import { ChessGame } from './source/components/chess';
import { Solitaire } from './source/components/solitaire';
import { DominoTable } from './source/components/domino-table';
import { WhoAmI } from './source/components/who-am-i';
import { PuzzleTrio } from './source/components/puzzle-trio';
import { Reversi } from './source/components/reversi';
import { Okey } from './source/components/okey';
import { Narde } from './source/components/narde';
import { Ludo } from './source/components/ludo';
import { ReactionTest } from './source/components/reaction-test';
import { TenSeconds } from './source/components/ten-seconds';
import { MiniGolf } from './source/components/mini-golf';
import { CoastRace } from './source/components/coast-race';
import { EstateGame } from './source/components/estate-game';
import { DailyQuiz } from './source/components/daily-quiz';
import { dailyKey } from './source/lib/games/daily-quiz';
import { LocalNaval, LocalRace, OfflineQuiz, OfflineVampire } from './offline-games';
import { unlockGameSound } from './source/lib/game-sound';
import type { GameOptions } from './source/lib/game-options';
import type { DominoVariant } from './source/lib/games/domino-match';

type Launch = GameOptions & { id:string; count:number; variant:DominoVariant; category:string };
declare global { interface Window { masaStart: (options:Launch) => void } }
function Game({options}: {options:Launch}) {
  const {id, mode, difficulty, count, variant, category} = options;
  switch (id) {
    case 'ten-seconds': return <TenSeconds/>;
    case 'golf': return <MiniGolf count={count} bot={mode === 'bot' ? difficulty : undefined}/>;
    case 'race': return mode === 'local' ? <LocalRace difficulty={difficulty}/> : <CoastRace difficulty={difficulty}/>;
    case 'estate': return <EstateGame players={count} local={mode==='local'} difficulty={difficulty}/>;
    case 'daily-quiz': return <DailyQuiz initialDay={dailyKey()}/>;
    case 'reaction': return <ReactionTest/>;
    case 'vampire': return <OfflineVampire count={count} bot={mode==='bot'} difficulty={difficulty}/>;
    case 'ludo': return <Ludo count={count} bot={mode==='bot'} difficulty={difficulty}/>;
    case 'okey-101': return <Okey/>;
    case 'narde': return <Narde/>;
    case 'reversi': return <Reversi/>;
    case 'mines': case 'lights': case 'code-breaker': return <PuzzleTrio game={id}/>;
    case 'who-am-i': return <WhoAmI/>;
    case 'domino': return <DominoTable variant={variant} count={count} difficulty={difficulty} local={mode==='local'}/>;
    case 'solitaire': return <Solitaire/>;
    case 'chess': return <ChessGame/>;
    case 'checkers': return <Checkers/>;
    case 'naval': return mode==='local' ? <LocalNaval/> : <Naval/>;
    case 'sliding-puzzle': return <SlidingPuzzle/>;
    case 'hangman': return <Hangman/>;
    case 'block-master': return <BlockMaster/>;
    case 'xo': return <XoGame {...options}/>;
    case '2048': return <SoloGame kind="2048"/>;
    case 'memory': return <MemoryGame {...options}/>;
    case 'connect-4': return <ConnectGame {...options}/>;
    case 'quiz': return <OfflineQuiz count={count} bot={mode==='bot'} difficulty={difficulty} category={category}/>;
    case 'sudoku': return <Sudoku/>;
    default: throw new Error('Unknown game ' + id);
  }
}

function Playing({options}: {options:Launch}) {
  const game = catalog.find(game => game.id === options.id)!;
  const {preferences} = usePreferences();
  const [help, showHelp] = useState(false);
  useEffect(() => {
    const request = () => showHelp(true);
    document.addEventListener('masa:help', request);
    document.addEventListener('pointerdown', unlockGameSound);
    window.MasaApp?.postMessage('ready');
    return () => {
      document.removeEventListener('masa:help',request);
      document.removeEventListener('pointerdown',unlockGameSound);
    };
  }, []);
  return <div className={'m-shell m-playing m-themed-game m-mobile ' + (preferences.theme === 'dark' ? 'm-dark' : 'm-light')}
    data-gameplay={game.artwork} data-mode={options.mode} data-count={options.count}
    style={{...coverColors(game.artwork),...gameplayColors(game.artwork)} as CSSProperties}>
    <GameFeedback/>
    <main className="main-content m-game-content">
      {options.mode!=='solo' && options.id!=='who-am-i' && <div className="mobile-match">
        {Array.from({length:options.count},(_,seat) => <div className="mobile-seat" key={seat}>
          <i aria-hidden="true"/>{seat===0 || options.mode==='local' ? 'Player ' + (seat+1) : options.count===2 ? 'Bot' : 'Bot ' + seat}
        </div>)}
      </div>}
      <Game options={options}/>
    </main>
    {help && <GameHelp game={game} open onClose={() => showHelp(false)}/>}
  </div>;
}

const root = createRoot(document.getElementById('root')!, {onUncaughtError: () => window.MasaApp?.postMessage('error')});
window.masaStart = options => {
  window.masaGamePath = '/oyna/' + options.id;
  window.masaGameSearch = '?' + new URLSearchParams({
    mode:options.mode,difficulty:options.difficulty,players:String(options.count),variant:options.variant
  });
  root.render(<PreferencesProvider><Playing key={JSON.stringify(options)} options={options}/></PreferencesProvider>);
};
if (new URLSearchParams(location.search).has('covers')) {
  root.render(<div id="covers" className="m-shell m-modern m-dark">{catalog.map(game =>
    <div id={'cover-' + game.id} className="m-cover-shot" key={game.id} style={{width:320}}><GameCover kind={game.artwork}/></div>
  )}</div>);
}
