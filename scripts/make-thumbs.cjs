// 옷장 목록 그림 미리 찍기: 탁구채·몸·머리·얼굴·탁구공·탁구대·감정표현·스매시 연출 아이템을 3D로 그려 src/thumbs/<아이템 id>.webp 로 저장한다.
// 아이템을 추가하거나 모양을 바꾸면 한 번 실행: npm run thumbs
// (그림 파일이 없는 아이템은 게임이 예전처럼 그 자리에서 찍는다 — 느릴 뿐 고장은 아님)
// 전설(스매시 빼고)·신화 스매시(AI 배경 그림)는 뽑기 등장용 큰 그림(512px)도 src/thumbs/big/<id>.webp 로 (gachaShow.js — 깨는 순간 3D로 찍으면 화면이 멈칫)
// npm run thumbs -- --big : 큰 그림만 (목록 그림은 그대로)
// 🛋️ 가구점 목록 그림(가구·묶음·벽지·바닥, 240×180)도 src/thumbs/furn/<id>.webp 로 (furnShop.js — 처음 열 때 64장을 찍느라 창이 늦게 뜨던 것) · npm run thumbs -- --furn : 가구만
// 🎣 낚시 아이템(낚싯대·찌, 256px)은 src/thumbs/gear/<id>.webp 로 (fishing/gearThumb.js) · npm run thumbs -- --gear : 낚시 아이템만
const { chromium } = require('playwright');
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const PORT = 5199;
const OUT = path.join(__dirname, '..', 'src', 'thumbs');
const bigOnly = process.argv.includes('--big');
const furnOnly = process.argv.includes('--furn');
const gearOnly = process.argv.includes('--gear');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--')); // 아이템 id를 주면 그것만

(async () => {
  const vite = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
  try {
    await new Promise((r) => setTimeout(r, 3000));
    const browser = await chromium.launch();
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/outfits.html`); // 가벼운 페이지 (게임 화면은 안 띄움)
    await page.evaluate(() => document.fonts.load('20px Jua')); // 탁구대 그림 속 글씨
    const shots = furnOnly || gearOnly ? [] : await page.evaluate(async ({ only, bigOnly }) => {
      const I = await import('/src/items.js');
      const E = await import('/src/emoteThumb.js'); // 😀 감정표현 포즈 그림
      const make = { paddle: I.paddleImage, body: I.outfitImage, head: I.headImage, face: I.faceImage, acc: I.accImage, ball: I.ballImage, table: I.tableImage, emote: E.emoteImage, smash: I.smashImage };
      const toWebp = (url, q = 0.92) => new Promise((res) => {
        const img = new Image();
        img.onload = () => {
          const c = document.createElement('canvas');
          c.width = img.width; c.height = img.height;
          c.getContext('2d').drawImage(img, 0, 0);
          res(c.toDataURL('image/webp', q));
        };
        img.onerror = () => res('');
        img.src = url;
      });
      const out = [];
      const BIG = ['body', 'head', 'face', 'acc', 'ball', 'table', 'emote', 'paddle']; // 탁구채는 3D가 꺼졌을 때 대신 보여 줄 그림
      for (const it of I.ITEMS) {
        if (!make[it.cat] || (only.length && !only.includes(it.id))) continue;
        if (it.cat === 'emote' && it.grade === 'myth') continue; // 🔴 신화 감정표현 = scripts/emote-pics.cjs로 따로 찍음 (덮어쓰지 않게)
        if (it.cat === 'smash' && it.grade === 'myth') { // 👑 신화 스매시 = 컷신 AI 배경을 잘라서 (목록 = 그림+상징, 큰 그림 = 그림만)
          if (!bigOnly) out.push([it.id, await toWebp(await I.smashArtImage(it, 128, true), 0.85)]);
          out.push(['big/' + it.id, await toWebp(await I.smashArtImage(it, 512, false), 0.8)]);
          continue;
        }
        if (!bigOnly) {
          const png = await make[it.cat](it, 128); // 감정표현은 Promise
          out.push([it.id, png ? await toWebp(png) : '']);
        }
        if ((it.grade === 'legend' || (it.grade === 'myth' && it.cat === 'paddle')) && it.pool !== 'earn' && BIG.includes(it.cat)) {
          const png = await make[it.cat](it, 512); // 같은 크기 그림이 캐시에 있으면 그대로 (탁구채 외는 크기별로 따로 찍음)
          out.push(['big/' + it.id, png ? await toWebp(png) : '']);
        }
      }
      return out;
    }, { only, bigOnly });
    if (gearOnly || (!bigOnly && !furnOnly && !only.length)) { // 🎣 낚시 아이템
      const gear = await page.evaluate(async (only) => {
        const L = (await import('/src/games/fishing/gearThumb.js')).gearShots(256, only);
        return Promise.all(L.map(([id, url]) => new Promise((res) => { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); res([id, c.toDataURL('image/webp', 0.9)]); }; img.src = url; })));
      }, only);
      for (const [id, url] of gear) shots.push(['gear/' + id, url]);
    }
    if (!bigOnly && !gearOnly && !only.length) { // 🛋️ 가구점
      const furn = await page.evaluate(async () => (await import('/src/games/home/furnStage.js')).furnThumbShots());
      for (const [id, url] of furn) shots.push(['furn/' + id, url]);
    }
    await browser.close();
    fs.mkdirSync(path.join(OUT, 'big'), { recursive: true });
    fs.mkdirSync(path.join(OUT, 'furn'), { recursive: true });
    fs.mkdirSync(path.join(OUT, 'gear'), { recursive: true });
    let n = 0;
    for (const [id, url] of shots) {
      if (!url.startsWith('data:image/webp')) { console.log('실패:', id); continue; }
      fs.writeFileSync(path.join(OUT, id + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
      n++;
    }
    console.log(`그림 ${n}개 저장 → src/thumbs/ (전설 큰 그림은 src/thumbs/big/)`);
  } finally {
    vite.kill();
  }
})();
