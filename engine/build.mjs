import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('.', import.meta.url));
const out = path.resolve(root, '../assets/game');
const source = path.join(root, 'source');
const bridge = path.join(root, 'offline-bridge.tsx');
function fromSource(name) {
  const base = path.join(source, name);
  return ['', '.ts', '.tsx', '/index.ts'].map(ext => base + ext)
    .find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
}
await build({
  absWorkingDir: root, entryPoints: ['game.tsx'], outdir: out,
  bundle: true, minify: true, target: ['chrome105','safari16'],
  jsx: 'automatic', loader: { '.woff2': 'dataurl', '.woff': 'dataurl' },
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [{
    name: 'offline-game',
    setup(resolver) {
      resolver.onResolve({filter: /^(?:next\/navigation|@\/lib\/play-routing|\.\/play-link|\.\/reward-wallet)$/}, () => ({path:bridge}));
      resolver.onResolve({filter: /^@\//}, call => ({path:fromSource(call.path.slice(2))}));
      resolver.onResolve({filter: /^\.\/images\//}, call => call.kind === 'url-token' ? { path: call.path, external: true } : undefined);
      resolver.onLoad({filter: /narde-audio\.ts$/}, async call => {
        const source = fs.readFileSync(call.path,'utf8');
        const audio = {};
        for (const kind of ['stone','dice']) audio[kind] = 'data:audio/wav;base64,' + fs.readFileSync(path.join(out,'audio','narde-' + kind + '.wav')).toString('base64');
        return {loader:'ts', contents:source.replace('fetch(' + '\x60/audio/narde-\x24{kind}.wav\x60' + ')', 'fetch((' + JSON.stringify(audio) + ')[kind])') };
      });
    }
  }]
});
fs.copyFileSync(path.join(root, 'index.html'), path.join(out,'index.html'));

const catalogModule = await build({
  absWorkingDir: root, entryPoints: ['catalog.ts'], bundle: true, platform: 'node', format: 'esm', write: false
});
const {catalog} = await import('data:text/javascript;base64,' + Buffer.from(catalogModule.outputFiles[0].contents).toString('base64'));
fs.writeFileSync(path.join(root,'../assets/catalog.json'), JSON.stringify(catalog,null,2) + '\n');
console.log(catalog.length + ' games bundled.');
const packages = ['@fontsource/poppins','chess.js','react','react-dom','lucide-react','three'];
const notices = packages.map(name => name + '\n\n' + fs.readFileSync(path.resolve(root,'../node_modules',name,'LICENSE'),'utf8'));
fs.writeFileSync(path.join(out,'THIRD-PARTY-LICENSES.txt'), notices.join('\n\n----------\n\n') + '\n');
