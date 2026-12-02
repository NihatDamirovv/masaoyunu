// Copies the gameplay-only dependency tree from a local masaoyunu.az checkout.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const original = path.resolve(process.argv[2] ?? '');
const root = fileURLToPath(new URL('.', import.meta.url));
const ts = createRequire(path.join(original, 'package.json'))('typescript');
const files = new Set();
const exclusions = new Set(['components/play-link.tsx','components/reward-wallet.tsx','lib/play-routing.ts']);

function add(relative) {
  const source = path.join(original, 'src', relative);
  const actual = ['', '.tsx', '.ts', '.css', '/index.ts'].find(ext => fs.existsSync(source + ext) && fs.statSync(source + ext).isFile());
  if (actual === undefined) throw Error('Missing source: ' + relative);
  const file = (relative + actual).replaceAll('\\', '/');
  if (files.has(file) || exclusions.has(file)) return;
  files.add(file);
  let body = fs.readFileSync(source + actual, 'utf8');
  if (/\.[jt]sx?$/.test(file)) {
    const syntax = ts.createSourceFile(source + actual, body, ts.ScriptTarget.Latest, true);
    for (const statement of syntax.statements) {
      if (!(ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement)) ||
          statement.importClause?.isTypeOnly || statement.isTypeOnly || !statement.moduleSpecifier) continue;
      if (statement.importClause?.namedBindings && ts.isNamedImports(statement.importClause.namedBindings) &&
          !statement.importClause.name && statement.importClause.namedBindings.elements.every(item => item.isTypeOnly)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (specifier.startsWith('@/')) add(specifier.slice(2));
      if (specifier.startsWith('.')) add(path.posix.normalize(path.posix.join(path.posix.dirname(file), specifier)));
    }
  }
  body = body.replaceAll('/images/', './images/').replaceAll('/game-covers/', './game-covers/')
    .replaceAll('/tutorials/', './tutorials/').replaceAll('/promo-clips/', './promo-clips/')
    .replaceAll('window.location.search', 'window.masaGameSearch');
  const dest = path.join(root, 'source', file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, body);
}

const components = 'xo-game solo-games memory-game connect-game sudoku block-master hangman sliding-puzzle naval naval-board checkers chess solitaire domino-table who-am-i puzzle-trio reversi okey narde ludo reaction-test ten-seconds mini-golf coast-race estate-game daily-quiz game-cover game-feedback game-help';
for (const item of components.split(' ')) add('components/' + item);
for (const item of ['app/globals.css', 'components/game-polish.css', 'components/game-play-theme.css', 'components/table-interactions.css', 'components/vampire.css', 'lib/game-palette.ts', 'lib/game-modes.ts']) add(item);

const quiz = fs.readFileSync(path.join(original, 'server/quiz.ts'), 'utf8');
const quizBank = quiz.match(/export const bank = \[[\s\S]*?\];/)?.[0];
if (!quizBank) throw Error('Quiz bank missing');
fs.writeFileSync(path.join(root, 'source/lib/quiz-bank.ts'), quizBank + '\n');
const vampire = fs.readFileSync(path.join(original, 'server/vampire-game.ts'), 'utf8');
fs.writeFileSync(path.join(root, 'source/lib/vampire-game.ts'), vampire.replaceAll('../src/lib/vampire', './vampire'));
add('lib/vampire.ts');

const assets = path.join(root, '..', 'assets', 'game');
for (const relative of ['images/sliding', 'images/memory-objects', 'game-covers', 'tutorials', 'audio']) {
  fs.cpSync(path.join(original, 'public', relative), path.join(assets, relative), { recursive: true });
}
fs.mkdirSync(path.join(assets, 'promo-clips'), {recursive:true});
fs.copyFileSync(path.join(original, 'public/promo-clips/ten-seconds.mp4'), path.join(assets, 'promo-clips/ten-seconds.mp4'));
fs.copyFileSync(path.join(original, 'public/images/masaoyunu-mascot.png'), path.join(root, '..', 'assets', 'mascot.png'));
console.log('Copied ' + files.size + ' gameplay source files.');
