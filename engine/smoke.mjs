import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const assets = path.join(root,'assets');
const entry = pathToFileURL(path.join(assets,'game/index.html')).href;
const catalog = JSON.parse(fs.readFileSync(path.join(assets,'catalog.json'),'utf8'));
const browser = await chromium.launch({channel:process.env.MASA_BROWSER || 'msedge', headless:true});
const context = await browser.newContext({viewport:{width:Number(process.env.MASA_WIDTH || 390),height:760},hasTouch:true,isMobile:true,offline:true});
const page = await context.newPage();
const errors = [];
let session = 'startup';
page.on('pageerror', error=>errors.push(session+': '+error.message));
page.on('console', message=>{
  if (message.type()==='error') errors.push(session+': '+message.text());
});
page.on('request', request=>{
  if (/^https?:/.test(request.url())) errors.push(session+': remote request '+request.url());
});
await page.addInitScript(()=>{
  window.masaMessages=[];
  window.MasaApp={postMessage:message=>window.masaMessages.push(message)};
});
const button = (name) => page.getByRole('button',{name,exact:true});
async function open(game, mode, changes={}) {
  session = game.id + '/' + mode.id + '/' + (changes.difficulty ?? 'easy');
  await page.goto(entry);
  await page.evaluate(options=>window.masaStart(options),{
    id:game.id,mode:mode.id,difficulty:'easy',count:mode.counts[0],variant:'101',category:'all',...changes
  });
  await page.waitForFunction(()=>window.masaMessages.includes('ready')||window.masaMessages.includes('error'));
  assert(!await page.evaluate(()=>window.masaMessages.includes('error')), session+' could not render');
  await page.locator('main > :not(.mobile-match)').first().waitFor();
  await page.waitForTimeout(75);
  const bounds=await page.evaluate(()=>({width:document.documentElement.clientWidth,actual:document.documentElement.scrollWidth}));
  assert(bounds.actual <= bounds.width + 2, session+' scrolls sideways '+JSON.stringify(bounds));
}
function get(id,mode='local') {
  const game=catalog.find(game=>game.id===id);
  return [game,game.modes.find(item=>item.id===mode)];
}
try {
  if (process.argv.includes('--covers')) {
    await page.goto(entry+'?covers');
    await page.locator('#covers').waitFor();
    await page.evaluate(async()=>{
      await document.fonts.ready;
      await Promise.all([...document.images].map(image=>{image.loading='eager'; return image.decode();}));
    });
    fs.mkdirSync(path.join(assets,'covers'),{recursive:true});
    for (const game of catalog) {
      const cover=page.locator('#cover-'+game.id+' > :first-child');
      await cover.screenshot({path:path.join(assets,'covers',game.id+'.png'),animations:'disabled'});
    }
    console.log('Rendered '+catalog.length+' original game covers.');
  } else {
    let sessions=0;
    for (const game of catalog) for (const mode of game.modes) {
      await open(game,mode);
      sessions++;
      if (mode.id==='bot') for (const difficulty of ['medium','hard']) {
        await open(game,mode,{difficulty});
        sessions++;
      }
    }
    await open(...get('xo'));
    const squares=page.locator('.xo-board button');
    assert.equal(await squares.count(),9);
    for (const index of [0,3,1,4,2]) await squares.nth(index).click();
    await page.getByText('Player 1 qalib gəldi!',{exact:true}).first().waitFor();
    await open(...get('xo','bot'),{difficulty:'hard'});
    await squares.nth(0).click();
    await page.waitForFunction(()=>document.querySelectorAll('.xo-board button:disabled').length===2 ||
      document.querySelectorAll('.xo-board button svg').length>=2);
    await page.evaluate(()=>document.dispatchEvent(new Event('masa:help')));
    await page.getByRole('dialog').waitFor();
    await open(...get('naval'));
    await button('Hazıram').click();
    await page.getByRole('button',{name:/Avtomatik|Təsadüfi/}).first().click();
    await page.getByRole('heading',{name:/Player 2/}).waitFor();
    await open(...get('okey-101'));
    await button('Hazıram').click();
    await page.locator('.ok-rack > button').first().click();
    await button('Seçilən daşı at').click();
    await page.getByRole('heading',{name:/Player 2/}).waitFor();
    assert.equal(await page.locator('.ok-rack').count(),0);
    await button('Hazıram').click();
    await button('Ortadan götür').click();
    await page.locator('.ok-rack > button').first().click();
    await button('Seçilən daşı at').click();
    await page.getByRole('heading',{name:/Player 1/}).waitFor();
    await open(...get('quiz'));
    await button('Hazıram').click();
    await page.locator('.mobile-options button').first().click();
    await button('Hazıram').click();
    await page.locator('.mobile-options button').first().click();
    await button('Növbəti sual').click();
    await page.getByRole('heading',{name:/Player 1/}).waitFor();
    await open(...get('vampire'),{count:4});
    for (let i=0;i<4;i++) {
      await button('Hazıram').click();
      await page.getByRole('button',{name:/^(Keç|Davam et)$/}).click();
    }
    await button('Səsverməyə keç').click();
    await button('Hazıram').click();
    for (const game of catalog)
      assert(fs.statSync(path.join(assets,'covers',game.id+'.png')).size > 400, game.id+' missing cover');
    console.log(sessions+' offline game/mode/difficulty launches and interactive checks passed.');
  }
  assert.deepEqual(errors,[]);
} finally {
  await browser.close();
}
