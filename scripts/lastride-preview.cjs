/* 09시 로비 '마지막 퇴근길' 배경 영상 만들기: 실제 게임 화면(lastride-look.html)을 한 장면씩 찍어 이어 붙임 (폰·글자 없이 창밖만)
   장면 모양을 바꾸면 다시 찍기 →  node scripts/lastride-preview.cjs <임시폴더>          (ffmpeg 필요)
   한 장씩만 보기                →  node scripts/lastride-preview.cjs <임시폴더> still
   찍어 둔 것으로 다시 묶기만     →  node scripts/lastride-preview.cjs <임시폴더> join */
const { chromium } = require('playwright'), { execFileSync } = require('child_process'), fs = require('fs'), path = require('path'), http = require('http');
const ROOT = path.join(__dirname, '../public'), OUT = process.argv[2], STILL = process.argv[3] === 'still', JOIN = process.argv[3] === 'join', FPS = 30, LEN = 7, X = 1;   // 장면 7초 + 겹치는 1초
if (!OUT) { console.log('임시폴더를 적어 주세요'); process.exit(1); }
const SHOTS = [['city', 5], ['out', 5], ['bridge', 7]];   // [장면, 몇 초부터]
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const srv = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
async function shoot(b, port, [name, t0]) {
    const dir = path.join(OUT, name); fs.mkdirSync(dir, { recursive: true });
    const p = await b.newPage({ viewport: { width: 960, height: 800 } }); p.on('pageerror', e => console.log('ERR', e.message));
    await p.route(/jsdelivr/, r => r.fulfill({ status: 200, body: '' }));
    await p.addInitScript(() => { let s = 11; Math.random = () => (s = s * 16807 % 2147483647) / 2147483647; });   // 찍을 때마다 같은 길
    await p.goto(`http://localhost:${port}/until09/lastride-look.html?scene=${name}&t=0`); await p.waitForSelector('body[data-ready="1"]', { timeout: 90000 }); await p.waitForTimeout(1500);
    await p.evaluate(() => { window.__go = async n => { const L = window.__look; for (let i = 0; i < n; i++) { const S = L.S; // 앞이 가장 멀리 트인 옆 차로로 저절로 비켜 감
        const room = l => Math.min(99, ...S.cars.filter(c => !c.hit && Math.abs(c.x - [-6, -2, 2, 6][l]) < 2.2 && c.d > S.d - 6).map(c => c.d - S.d)), best = [S.lane, S.lane - 1, S.lane + 1].filter(l => l >= 0 && l < 4 && (l === S.lane || room(l) > 12)).sort((a, b) => room(b) - room(a))[0];
        if (room(S.lane) < 34 && room(best) > room(S.lane) + 6) S.lane = best; L.step(1 / 60); for (let k = 0; k < 8; k++) await 0; } }; });
    await p.evaluate(n => __go(n), t0 * 60);
    const n = STILL ? 3 : (LEN + X) * FPS, gap = STILL ? 180 : 60 / FPS, w = Date.now();
    for (let i = 0; i < n; i++) { const u = await p.evaluate(async g => { __look.show(); const u = document.getElementById('cv').toDataURL('image/jpeg', .95); await __go(g); return u; }, gap); fs.writeFileSync(path.join(dir, String(i).padStart(4, '0') + '.jpg'), Buffer.from(u.split(',')[1], 'base64')); }
    console.log(name, n + '장', ((Date.now() - w) / 1000).toFixed(0) + '초', '부딪힘', await p.evaluate(() => __look.S.cars.filter(c => c.hit).length)); await p.close();
}
(async () => {
    if (!JOIN) {
    await new Promise(ok => srv.listen(0, ok)); const port = srv.address().port;
    const b = await chromium.launch({ args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'] });
    await Promise.all(SHOTS.map(s => shoot(b, port, s))); await b.close(); srv.close(); if (STILL) return;
    }
    // 장면끼리 1초씩 겹쳐 넘어가고, 끝은 처음 1초와 겹쳐 이음매 없이 반복
    const src = n => ['-framerate', FPS, '-i', path.join(OUT, n, '%04d.jpg')], ff = a => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a].map(String), { stdio: 'inherit' }), dst = path.join(ROOT, 'until09/img'); fs.mkdirSync(dst, { recursive: true });
    ff([...SHOTS.flatMap(s => src(s[0])), ...src(SHOTS[0][0]), '-filter_complex', `[0][1]xfade=duration=${X}:offset=${LEN}[a];[a][2]xfade=duration=${X}:offset=${LEN * 2}[b];[3]trim=duration=${X}[h];[b][h]xfade=duration=${X}:offset=${LEN * 3}[c];[c]trim=start=${X},setpts=PTS-STARTPTS,hqdn3d=2:1.5:4:4,scale=780:650,format=yuv420p[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', 29, '-preset', 'slow', '-movflags', '+faststart', '-an', path.join(dst, 'lastride-loop.mp4')]);
    ff(['-i', path.join(dst, 'lastride-loop.mp4'), '-frames:v', 1, '-q:v', 5, path.join(dst, 'lastride-loop.jpg')]);
    console.log('끝', fs.statSync(path.join(dst, 'lastride-loop.mp4')).size);
})().catch(e => { console.log('X', e.message); process.exit(1); });
