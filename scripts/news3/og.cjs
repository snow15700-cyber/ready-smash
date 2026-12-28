// 🔗 링크 미리보기(public/og.jpg, 1200×630)와 단톡방 홍보 사진 4장 (docs/dev/modes.md 5장, 12/28 사용자)
// 쓰는 법: npx vite --port 5199 를 켜 둔 채, 같은 <임시폴더>에
//   node scripts/news3/village.cjs <폴더> og · SIZE=1600x1200 node scripts/news3/village.cjs <폴더> rink 95 · SIZE=1600x1200 node scripts/news3/plaza.cjs <폴더> photo · SIZE=1280x960 node scripts/news3/plaza.cjs <폴더> drive 95
//   PHOTO=1 node scripts/news3/until09.cjs <폴더> night:19 (morning:9 · evening:13.2 · gaiden:64 도 하나씩)
//   → node scripts/news3/og.cjs <폴더>   = public/og.jpg + <폴더>/promo-1~4.jpg. 그림을 바꾸면 index.html의 og.jpg?v= 숫자 올리기
const fs = require('fs'), path = require('path'), { open } = require('./rig.cjs'), DIR = process.argv[2], uri = (f) => 'data:image/jpeg;base64,' + fs.readFileSync(path.join(DIR, f)).toString('base64');
const HEAD = `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gowun+Batang:wght@700&display=block"><style>
@font-face{font-family:P;font-weight:600;src:url(data:font/otf;base64,${fs.readFileSync(path.join(__dirname, '../../node_modules/pretendard/dist/public/static/Pretendard-SemiBold.otf')).toString('base64')})}
*{box-sizing:border-box;margin:0}body{position:relative;overflow:hidden;background:#1e182d;color:#efe0c2;word-break:keep-all;font-family:P;font-weight:600;text-shadow:0 2px 4px #120e20cc,0 0 26px #120e20cc}
h1{font-family:'Gowun Batang';font-weight:700;letter-spacing:-.02em}.bg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.s{position:absolute;inset:0}`;
const OG = `${HEAD}body{width:1200px;height:630px;text-align:center}.bg{filter:brightness(1.22) saturate(1.06)}.s{background:linear-gradient(180deg,#120e20b8 0,#120e2080 190px,transparent 330px)}
header{position:absolute;top:36px;left:0;right:0}p{font-size:32px}h1{font-size:80px;line-height:1.16;margin-top:6px;color:#ffd48a}</style><img class="bg" src="${uri('og.jpg')}"><div class="s"></div><header><p>준비하시고, 스매시!</p><h1>바다 건너에<br>우리 마을이 생겼어요</h1></header>`;
const card = (body, t, d, pos = '50% 50%') => `${HEAD}body{width:1600px;height:1200px}.bg{object-position:${pos}}.s{background:linear-gradient(0deg,#120e20e0 0,#120e209c 210px,transparent 430px)}
footer{position:absolute;left:72px;right:72px;bottom:60px}h1{font-size:88px;line-height:1.2;color:#ffd48a}p{font-size:40px;margin-top:10px}.g{position:absolute;inset:0 0 232px;display:grid;grid-template:1fr 1fr/1fr 1fr;gap:6px;background:#1e182d}.g div{position:relative;overflow:hidden}.g img{width:100%;height:100%;object-fit:cover;object-position:50% 60%}.g b{position:absolute;left:28px;top:22px;font-size:34px;font-weight:600}</style>${body}<div class="s"></div><footer><h1>${t}</h1><p>${d}</p></footer>`;
const img = (f) => `<img class="bg" src="${uri(f)}">`;
const PROMO = [
  card(img('photo-f/000.jpg'), '광장이 새 섬이 되었어요', '빛과 그림자, 눈과 나무까지 새로 그렸어요'),
  card(`<div class="g">${[['night', '소풍길'], ['morning', '출근길'], ['evening', '퇴근길'], ['gaiden', '네온 출근길']].map(([k, n]) => `<div><img src="${uri(`t-${k}-00.jpg`)}"><b>${n}</b></div>`).join('')}</div>`, '09시 길도 모두 새로 그렸어요', '하늘과 건물, 젖은 도로까지 또렷해졌어요'),
  card(img('drive-f/001.jpg'), '내 차로 섬 드라이브', '부품을 모아 13강까지 강화하고, 친구도 태워요'),
  card(img('rink-f/000.jpg'), '바다 건너 겨울 마을', '집이 없어도, 손님이어도 놀러 올 수 있어요'),
];
(async () => {
  const p = await open('/blank.html'), shot = async (html, w, h, f, quality) => { await p.setViewportSize({ width: w, height: h }); await p.setContent('<!doctype html><meta charset="utf-8">' + html, { waitUntil: 'load' }); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(400); await p.screenshot({ path: f, type: 'jpeg', quality }); console.log(f, Math.round(fs.statSync(f).size / 1024) + 'KB'); };
  await shot(OG, 1200, 630, path.join(__dirname, '../../public/og.jpg'), 88);
  for (const [i, h] of PROMO.entries()) await shot(h, 1600, 1200, path.join(DIR, `promo-${i + 1}.jpg`), 90);
  await p.shut();
})().catch((e) => { console.log('X', e.message); process.exit(1); });
