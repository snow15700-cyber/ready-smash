// ❄️ 겨울 맞이 대단장 2 그림 2장 (docs/dev/xmas.md 9-2장) — 단톡방용 1080×1350(2배) docs/dev/ref/news2-poster.jpg · 카톡 등 링크 미리보기 1200×630 public/og.jpg
// 쓰는 법: npx vite --port 5199 를 켜 둔 채  node scripts/news2/village.cjs <임시폴더> poster · 같은 명령으로 og  →  node scripts/news2/poster.cjs <임시폴더> [og]  (og = 링크 미리보기만. 바꾸면 index.html의 og.jpg?v= 숫자 올리기)
const { chromium } = require('playwright'), fs = require('fs'), path = require('path'), DIR = process.argv[2];
if (!DIR) { console.log('임시폴더를 적어 주세요'); process.exit(1); }
const root = path.join(__dirname, '../..'), uri = (f) => `data:image/${f.endsWith('png') ? 'png' : 'webp'};base64,` + fs.readFileSync(f).toString('base64'), pic = (n) => uri(path.join(root, 'public/news3', n + '.webp'));
const CARDS = [['home', '내 집 꾸미기', '50% 50%'], ['rink', '펭귄 클럽', '50% 60%'], ['drive', '내 차로 드라이브', '50% 70%'], ['lastride', '마지막 퇴근길', '50% 50%']];
const html = () => `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&display=block&text=${encodeURIComponent([...new Set('준비하시고, 스매시! 겨울 맞이 대단장 2 바다 건너에 우리 마을이 생겼어요 집이 없어도 손님이어도 놀러 올 수 있어요 ready-smash.vercel.app' + CARDS.map((c) => c[1]).join(''))].join(''))}"><style>
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;font-family:Jua;color:#fff6e6;background:#16263A;position:relative;overflow:hidden;word-break:keep-all}
.hero{position:absolute;left:0;top:0;width:1080px;height:920px;filter:brightness(1.12) saturate(1.05)}
.shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,20,45,.62) 0,rgba(10,20,45,.34) 250px,transparent 400px,transparent 800px,#16263A 915px)}
header{position:absolute;top:52px;left:0;right:0;text-align:center;text-shadow:0 4px 0 rgba(8,18,38,.55),0 0 34px rgba(8,18,38,.7)}
.n{font-size:38px;color:#EAE0CF}h1{font-weight:400;font-size:108px;line-height:1.08;color:#FFC469;margin-top:10px}
.row{position:absolute;left:44px;right:44px;top:926px;display:grid;grid-template-columns:repeat(4,1fr);gap:18px}
.c{border-radius:24px;overflow:hidden;background:#24405f;text-align:center}.c img{display:block;width:100%;height:186px;object-fit:cover}.c b{display:block;font-weight:400;font-size:30px;padding:13px 0 14px;white-space:nowrap}
.go{position:absolute;left:44px;right:44px;bottom:36px;height:110px;border-radius:28px;background:#FF8A1F;color:#2b1400;display:flex;align-items:center;justify-content:space-between;padding:0 38px;font-size:36px}.go b{font-weight:400;font-size:42px}
</style><img class="hero" src="${uri(path.join(DIR, 'poster.png'))}"><div class="shade"></div>
<header><div class="n">준비하시고, 스매시! 겨울 맞이 대단장 2</div><h1>바다 건너에<br>우리 마을이 생겼어요</h1></header>
<div class="row">${CARDS.map(([n, t, p]) => `<div class="c"><img src="${pic(n)}" style="object-position:${p}"><b>${t}</b></div>`).join('')}</div>
<div class="go"><span>집이 없어도 놀러 올 수 있어요</span><b>ready-smash.vercel.app</b></div>`;
const og = () => `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&display=block&text=${encodeURIComponent('준비하시고, 스매시!바다 건너에 우리 마을이 생겼어요')}"><style>
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;font-family:Jua;position:relative;overflow:hidden;text-align:center}
img{position:absolute;inset:0;width:100%;height:100%;filter:brightness(1.18) saturate(1.06)}.s{position:absolute;inset:0;background:linear-gradient(180deg,rgba(10,20,45,.6) 0,rgba(10,20,45,.36) 200px,transparent 330px)}
header{position:absolute;top:24px;left:0;right:0;text-shadow:0 4px 0 rgba(8,18,38,.6),0 0 30px rgba(8,18,38,.7)}.n{font-size:38px;color:#fff6e6}h1{font-weight:400;font-size:94px;line-height:1.02;color:#FFC469;margin-top:4px}
</style><img src="${uri(path.join(DIR, 'og.png'))}"><div class="s"></div><header><div class="n">🏓 준비하시고, 스매시!</div><h1>바다 건너에<br>우리 마을이 생겼어요</h1></header>`;
async function link(b) {
  const p = await b.newPage({ viewport: { width: 1200, height: 630 } }); await p.setContent(og(), { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
  const f = path.join(root, 'public/og.jpg'); await p.screenshot({ path: f, type: 'jpeg', quality: 88 }); console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB', await p.evaluate(() => [...document.fonts].map((x) => x.status).join()));
}
(async () => {
  const proxy = process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY } : undefined;
  const b = await chromium.launch({ args: ['--no-sandbox'], proxy }); if (process.argv[3] === 'og') { await link(b); await b.close(); return; }
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 2 });
  await p.setContent(html(), { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready);
  console.log(await p.evaluate(() => ({ jua: [...document.fonts].map((f) => f.status).join(), over: [...document.querySelectorAll('.c b,h1,.go,.n')].filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent) })));
  const f = path.join(root, 'docs/dev/ref/news2-poster.jpg'); await p.screenshot({ path: f, type: 'jpeg', quality: 90 }); console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB'); await b.close();
})().catch((e) => { console.log('X', e.message); process.exit(1); });
