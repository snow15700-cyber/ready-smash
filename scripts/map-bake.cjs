// 🗺️ 지도 그림 굽기 (docs/dev/map.md 2장) — 찍은 큰 그림에 색·하늘빛·본관·건물 그림자를 미리 입혀, 게임에서는 효과 계산 없이 띄움
// map-pics.cjs가 끝에 저절로 부름: bake(browser, 'plaza'|'village', 때, 찍은 폴더, 내놓을 폴더) → <곳>-<때>-1600.webp·-2560.webp + 건물 조각 + <곳>.json
const fs = require('fs'), path = require('path');
const BASE_F = 'saturate(.8) brightness(.9)', PIECE_F = 'brightness(1.1) saturate(1.1)', SIZES = [1600, 2560];
const AIR = {
  village: 'linear-gradient(#ffc9a0b8, #f5a98a55 9%, transparent 26%), radial-gradient(60% 46% at 74% -6%, #fff1cfcc, #ffd9a455 45%, transparent 75%), linear-gradient(transparent 82%, #15102566)',
  plaza: 'radial-gradient(46% 30% at 76% -4%, #ffe9c0, #ffc78a88 45%, transparent 78%), linear-gradient(#ffb98e, #e59a92 6%, #b27f9ccc 13%, #6f639d88 21%, transparent 31%), linear-gradient(transparent 82%, #15102566)',
};
async function bake(browser, what, time, from, to) {
  const { BIG } = await import('../src/games/map/big.js'), J = JSON.parse(fs.readFileSync(path.join(from, `${what}.json`))), url = (n) => 'data:image/webp;base64,' + fs.readFileSync(path.join(from, n)).toString('base64');
  const put = (n, u) => { fs.writeFileSync(path.join(to, n), Buffer.from(u.split(',')[1], 'base64')); console.log(n, Math.round(fs.statSync(path.join(to, n)).size / 1024) + 'KB'); };
  const pins = J.pins.filter((p) => p.box).map((p) => ({ ...p, g: BIG[p.id] || 1, pic: url(`${what}-${time}-${p.id}.webp`) }));
  for (const w of SIZES) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: w / 1280 }), at = ([x, y, W, H]) => `position:absolute;left:${x}%;top:${y}%;width:${W}%;height:${H}%`;
    await p.setContent(`<body style="margin:0;overflow:hidden"><img src="${url(`${what}-${time}.webp`)}" style="${at([0, 0, 100, 100])};filter:${BASE_F}"><div style="${at([0, 0, 100, 100])};background:${AIR[what]}"></div>${pins.filter((q) => q.deco).map((q) => `<img src="${q.pic}" style="${at(q.box)};filter:${BASE_F}">`).join('')}<canvas style="${at([0, 0, 100, 100])}"></canvas>`);
    await p.evaluate(async ([pins, w]) => { // 건물 그림자만 (건물은 화면 밖에 그려 안 보임)
      await Promise.all([...document.images].map((i) => i.decode())); const c = document.querySelector('canvas'), h = (c.height = ((c.width = w) * 9) / 16), g = c.getContext('2d'), far = w * 3;
      g.shadowColor = '#1a132899'; g.shadowBlur = w * 0.006; g.shadowOffsetX = far; g.shadowOffsetY = w * 0.0015;
      for (const q of pins) { if (q.deco) continue; const i = new Image(); i.src = q.pic; await i.decode(); const [x, y, W, H] = q.box, W2 = W * q.g, H2 = H * q.g; g.drawImage(i, ((x + W / 2 - W2 / 2) / 100) * w - far, ((y + H * 0.94 - H2 * 0.94) / 100) * h, (W2 / 100) * w, (H2 / 100) * h); }
    }, [pins, w]);
    const png = (await p.screenshot()).toString('base64');
    put(`${what}-${time}-${w}.webp`, await p.evaluate(async (s) => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.84); }, png));
    if (w === SIZES[0]) for (const q of pins) if (!q.deco) put(`${what}-${time}-${q.id}.webp`, await p.evaluate(async ([s, f]) => { const i = new Image(); i.src = s; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const g = c.getContext('2d'); g.filter = f; g.drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.9); }, [q.pic, PIECE_F]));
    await p.close();
  }
  fs.writeFileSync(path.join(to, `${what}.json`), JSON.stringify(J));
}
module.exports = { bake };
