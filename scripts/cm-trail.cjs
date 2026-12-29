// 09시 자취 확인(SQL 181 pingpong__cm_doubt)이 진짜 게임 규칙과 맞는지 보는 도우미 — check.cjs가 부름
// 진짜 게임 파일의 길(Road)·자취(Trail)·차 나오기·부딪힘 코드를 그대로 떼어 와서 로봇이 달림 → 규칙을 바꾸고 SQL을 안 고치면 점검이 빨간불
const fs = require('fs'), path = require('path'), vm = require('vm');
const JS = path.join(__dirname, '..', 'public', 'until09', 'js'), read = (f) => fs.readFileSync(path.join(JS, f), 'utf8');
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b, i); if (i < 0 || j < 0) throw new Error('cm-trail: 게임 파일에서 못 찾음: ' + a); return s.slice(i, j); };
const G = read('10a-ghost.js'), D = read('10-destination.js'), T = read('01-data.js'), S = read('09-game-state.js'), num = (n) => +new RegExp('const ' + n + '\\s*=\\s*([\\d.]+)').exec(S)[1];
const SRC = cut(G, 'const TRAIL_VER', 'const Ghost') + cut(T, 'const CAR_DB', 'const CAR_PRICE') + cut(T, 'const THEME_DB', 'const QUOTES') + read('10b-traffic.js') + cut(D, 'function sweptCollision', 'function onGameOver')
  + `;globalThis.X = { Road, Trail, spawnEnemies, sweptCollision, checkCollision, steerRoadCar, CAR_DB, theme(k) { selectedTheme = k; tConfig = THEME_DB[k]; enemies = []; }, get enemies() { return enemies; } };`;
const SLOW = num('SLOW_DURATION'), SHIELD = num('SHIELD_INVINCIBLE');
// 한 판 달리기 → { secs, seed, trail }. smart = false면 아무것도 안 하고 직진, dt = 한 프레임(초), max초가 되면 피하기를 그만둠
module.exports = function play({ course = 'morning', car = 'roadster', seed = 1, dt = 1 / 60, max = 150, smart = true, press = 0.18 }) {
  const W = 6, lanes = [-1.5 * W, -0.5 * W, 0.5 * W, 1.5 * W];
  const c = { window: {}, readyBigCar() {}, NUM_LANES: 4, laneCenters: lanes, Math, scene: { add() {} }, createEnemyCar: (k) => ({ mesh: { rotation: {}, position: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }); } } }, width: k === 'bus' ? 2.9 : 2.4, length: k === 'bus' ? 12 : k === 'van' ? 7.2 : 4.8 }) };
  vm.createContext(c); vm.runInContext('let selectedTheme, tConfig, enemies = [];' + SRC, c);
  const { Road, Trail } = c.X, ab = c.X.CAR_DB.find((x) => x.id === car).ability; c.X.theme(course); Road.start(seed); Trail.start();
  const p = { width: 2.2, length: 4.6, meshGroup: { position: { x: lanes[1], y: 0, z: 0 } } }, pos = p.meshGroup.position;
  let g = 0, lane = 1, jump = 0, jl = ab === 'EXTRA_JUMP' ? 3 : ab === 'TIME_SLOW' ? 0 : 2, slow = 0, sl = ab === 'TIME_SLOW' ? 2 : 0, shield = ab === 'SHIELD', inv = 0, wait = 0;
  for (;;) {
    // 로봇: 보이는 차(앞 170m)로 1.6초 앞까지 차선마다 언제 막히는지 보고, 가장 오래 버티는 길로. 못 피하면 뛰거나 느리게 (누르는 간격 press초)
    wait -= dt;
    if (smart && g < max && wait <= 0) {
      const v = Road.speed(Road.t), N = 32, DT = 0.05, hit = lanes.map(() => new Uint8Array(N + 4));
      for (const e of c.X.enemies) {
        const z = e.meshGroup.position.z; if (z < -170 || z > 12) continue;
        const u = v - e.speed, a = Math.floor((-z - e.length / 2 - 3.2) / u / DT), b = Math.ceil((-z + e.length / 2 + 2.6) / u / DT);
        for (const l of e.cut ? [0, 1, 2, 3].filter((i) => e.cut.includes(lanes[i])) : [lanes.indexOf(e.meshGroup.position.x)]) for (let k = Math.max(0, a); k <= b && k < N + 4; k++) hit[l][k] = 1;
      }
      const best = lanes.map(() => new Float32Array(N + 4)); // best[l][k] = k칸 뒤 l차선에서 앞으로 버티는 칸 수
      for (let k = N; k >= 0; k--) for (let l = 0; l < 4; l++) { if (hit[l][k]) continue; let m = 1 + (k < N ? best[l][k + 1] : 0); for (const o of [l - 1, l + 1]) if (o >= 0 && o < 4 && k + 3 <= N && !hit[o][k + 1] && !hit[o][k + 2] && !hit[l][k + 1]) m = Math.max(m, 2.98 + best[o][k + 3]); best[l][k] = m; }
      const stay = hit[lane][1] ? 0 : best[lane][1] + 1; let go = 0, top = stay;
      for (const d of [-1, 1]) { const o = lane + d; if (o >= 0 && o < 4 && !hit[o][1] && !hit[o][2] && best[o][3] + 2.98 > top) { top = best[o][3] + 2.98; go = d; } }
      if (go) { lane += go; Trail.add(go < 0 ? 'L' : 'R'); wait = press; }
      else if (stay < 3 && !jump && jl) { jl--; jump = 1; Trail.add('J'); }
      else if (stay < 9 && sl && slow <= 0) { sl--; slow = SLOW; Trail.add('T'); }
    }
    let ts = slow > 0 ? 0.5 : 1;
    if (slow > 0) { slow -= dt; if (slow <= 0) { slow = 0; ts = 1; } }
    g += dt; Road.t += dt * ts;
    pos.x += (lanes[lane] - pos.x) * (1 - Math.exp(-(ab === 'FAST_MOVE' ? 30 : 10) * dt));
    if (jump) { jump -= dt; if (jump <= 0) { jump = 0; Trail.add('D'); } }
    if (inv > 0) inv -= dt;
    c.X.spawnEnemies();
    for (let i = c.X.enemies.length - 1; i >= 0; i--) {
      const e = c.X.enemies[i], prev = e.meshGroup.position.z; e.meshGroup.position.z = Road.z(e); if (e.cut) c.X.steerRoadCar(e);
      if (e.meshGroup.position.z > 20) { c.X.enemies.splice(i, 1); continue; }
      if (jump && !e.noJump || inv > 0 || !(c.X.checkCollision(p, e) || c.X.sweptCollision(p, e, prev))) continue;
      if (shield) { shield = false; inv = SHIELD; Trail.add('S'); c.X.enemies.splice(i, 1); continue; }
      Trail.add('X'); return { course, car, seed, secs: Math.floor(g * 10) / 10, trail: Trail.text };
    }
  }
};
if (require.main === module) for (const course of ['morning', 'evening', 'night']) for (const car of ['roadster', 'time', 'suv']) { const r = module.exports({ course, car, seed: 7 + car.length }); console.log(course, car, r.secs, r.trail.length); }
