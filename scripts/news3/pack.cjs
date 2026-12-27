// 📦 찍은 영상을 게임에 넣기 (docs/dev/xmas.md 9-3장): node scripts/news3/pack.cjs <임시폴더> [이름…]  → public/news3/<id>.mp4 + 첫 그림 <id>.webp
const fs = require('fs'), path = require('path'), { ff } = require('./rig.cjs'), [, , OUT, ...ids] = process.argv, DST = path.join(__dirname, '../../public/news3');
const AT = { gacha: 3.4, entry: 3.7, snow: 1.1, furnish: 3.8, pet: 1.2, door: 3.5, carup: 3.2, tele: 3.4, roads: 4.6, carry: 1.6, tips: 3.6 }; // 영상이 뜨기 전에 보이는 그림 = 이 시각의 장면(초), 없으면 처음
fs.mkdirSync(DST, { recursive: true }); let sum = 0;
for (const id of ids.length ? ids : fs.readdirSync(OUT).filter((f) => /^[a-z]+\.mp4$/.test(f)).map((f) => f.slice(0, -4))) {
  const m = path.join(OUT, id + '.mp4'), w = path.join(DST, id + '.webp'); fs.copyFileSync(m, path.join(DST, id + '.mp4')); ff('-ss', AT[id] || 0, '-i', m, '-frames:v', 1, '-c:v', 'libwebp', '-quality', 80, w);
  const a = fs.statSync(m).size, b = fs.statSync(w).size; sum += a + b; console.log(id, Math.round(a / 1024) + 'KB', Math.round(b / 1024) + 'KB');
}
console.log('모두', (sum / 1048576).toFixed(1) + 'MB');
