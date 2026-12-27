// 앱·웹 아이콘 다시 만들기: node scripts/app-icon.cjs → public/icons/ (모양 = 광장 '빠른 매치' 단추, quietHud.css .qh-play)
const fs = require('fs'), path = require('path'), { chromium } = require('playwright');
const R = path.join(__dirname, '..'), OUT = path.join(R, 'public/icons');
const bat = fs.readFileSync(path.join(R, 'src/ui/quietIcons.js'), 'utf8').match(/bat: \['0 0 512 512', '([^']+)'/)[1];
// 단추 치수 그대로: 지름 82 + 짙은 테 3 + 크림 테 2 = 반지름 46, 그림 50
const mark = `<circle r="46" fill="#e9d6b0"/><circle r="44" fill="#2c2438"/><circle r="41" fill="url(#g)"/><path transform="translate(-25 -25) scale(.09765625)" d="${bat}" fill="#3a2c3f"/>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-46 -46 92 92"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fbf0d6"/><stop offset="1" stop-color="#dcc498"/></linearGradient><linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a3d6b"/><stop offset="1" stop-color="#241c36"/></linearGradient></defs>${body}</svg>`;
const round = svg(mark); // 바깥 투명(탭·PC)
const full = (s) => svg(`<rect x="-46" y="-46" width="92" height="92" fill="url(#n)"/><g transform="scale(${s})">${mark}</g>`); // 바탕 채움(휴대폰이 모서리를 깎음)
fs.writeFileSync(path.join(OUT, 'icon.svg'), round);
(async () => {
  const b = await chromium.launch(), p = await b.newPage();
  for (const [f, s, src] of [['icon-192', 192, round], ['icon-512', 512, round], ['icon-maskable-512', 512, full(.78)], ['apple-touch-icon', 180, full(.86)]]) {
    await p.setViewportSize({ width: s, height: s });
    await p.setContent(`<style>body{margin:0}svg{display:block;width:${s}px;height:${s}px}</style>${src}`);
    await p.screenshot({ path: path.join(OUT, f + '.png'), omitBackground: true });
  }
  await b.close();
})();
