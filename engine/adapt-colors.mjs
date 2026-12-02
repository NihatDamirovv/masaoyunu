import fs from 'node:fs';
function replace(component, changes) {
  const url = new URL('./source/components/' + component + '.tsx', import.meta.url);
  let text = fs.readFileSync(url,'utf8').replaceAll('\r','');
  for (const [before,after] of changes) {
    if (!text.includes(before)) throw Error(component + ': missing ' + before);
    text = text.replaceAll(before,after);
  }
  fs.writeFileSync(url,text);
}
replace('reversi',[
  ['Qara başlayır.', 'Player 1 başlayır.'],
  ['Qara daşlar qalib gəldi!', 'Player 1 qalib gəldi!'],
  ['Ağ daşlar qalib gəldi!', 'Player 2 qalib gəldi!'],
  ['Qara daşların növbəsidir', 'Player 1 növbədədir'],
  ['Ağ daşların növbəsidir', 'Player 2 növbədədir'],
  ['t("Qara")','"Player 1"'], ['t("Ağ")','"Player 2"'],
  ['"Qara daş"','"Mavi daş"'], ['"Ağ daş"','"Qırmızı daş"'],
]);
replace('narde', [['t(p === 0 ? "Ağ" : "Qara")','p === 0 ? "Player 1" : a.friend ? "Player 2" : "Bot"']]);
replace('ludo', [
  ['t("Oyunçu {0}", [index + 1])','"Player " + (index + 1)'],
  ['seat === 0 ? t("Sən")','seat === 0 ? "Player 1"'],
]);
replace('mini-golf', [['["#f7fff5", "#ffc363", "#c9b6ff", "#80eff4"]','["#65a8ff", "#ff777f", "#69d497", "#e9be61"]']]);
replace('chess', [
  ['Ağ daşların növbəsidir','Player 1 növbədədir'], ['Qara daşların növbəsidir','Player 2 növbədədir'],
  ['Ağ daşlar qalib gəldi!','Player 1 qalib gəldi!'], ['Qara daşlar qalib gəldi!','Player 2 qalib gəldi!'],
]);
replace('checkers', [
  ['Ağ daşların növbəsidir','Player 1 növbədədir'], ['Qara daşların növbəsidir','Player 2 növbədədir'],
  ['Ağ daşlar qalib gəldi!','Player 1 qalib gəldi!'], ['Qara daşlar qalib gəldi!','Player 2 qalib gəldi!'],
]);
replace('estate-game', [['t("Oyunçu {0}", [index + 1])','"Player " + (index + 1)']]);
replace('mini-golf', [['t("Oyunçu {0}", [index + 1])','"Player " + (index + 1)']]);
replace('memory-game', [['t(side === 0 ? "Birinci oyunçu" : "İkinci oyunçu")','"Player " + (side + 1)']]);
