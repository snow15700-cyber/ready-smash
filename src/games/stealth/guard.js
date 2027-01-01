// 📦 잠입 낚시 — 경비 한 명의 머릿속 (docs/dev/stealth-fishing.md 2장). three 없음: 자리·방향·'?'만 계산하고 모양은 look.js
// patrol 순찰 → ask '?' 멈춰 보고 다가옴 → chase '!' 추격 → search 놓치고 둘레 뒤지기 → patrol
//  · puff = 숨차서 허리 숙임 · fetch = 던져 준 물고기를 주워 물가에 놓아줌 · sting = 와사비에 눈이 매움 (셋 다 아무것도 못 봄)
//  · 제대로 숨기: 안 보이는 사이에 벽·나무·짐더미 옆에서 상자를 쓰면, 쫓던 경비도 그냥 짐인 줄 알고 지나감
//  · covered = 상자를 뒤집어써서 아무것도 못 보고 못 들음 (COVER.sec초) → 벗고 둘레를 뒤짐
//  · check = 가만히 있는 상자를 보러 와 들여다봄: 트인 자리면 들춰서 잡고, 벽·나무 옆이면 그냥 짐인 줄 알고 돌아감
import { ALERT, BEAT, BOXED as B, CALM_Z, COVER, EPISODES, GUARD as G, PATROL, POSTS, PUFF, SAY, TOSS, line } from './rules.js';
import { around, beside, reach, waterYaw } from './sight.js';

const BLIND = new Set(['covered', 'puff', 'fetch', 'sting']); // 이때는 아무것도 못 봄
export const blindNow = (g) => BLIND.has(g.st), hunting = (g) => g.st === 'chase' || g.st === 'puff';
const { hypot, atan2, sin, cos, min, max, abs, PI } = Math, wrap = (a) => atan2(sin(a), cos(a)), pick = line;
/* nav = PLAZA.nav · say(글) · onState(새 상태) · post = 맡은 곳(water 또는 POSTS 이름) · lv = EPISODES 하나 */
export function createGuard({ nav, say, onState, post = 'water', lv = EPISODES[0] }) {
  const g = { x: 0, z: 0, yaw: 0, st: 'patrol', sus: 0, odd: 0, exposed: false, speed: 0, range: lv.range, half: G.half, near: null, idle: '', carry: false, get t() { return t; }, get peeking() { return g.st === 'check' && peek > 0; } }; // odd = 상자가 이상해 보이는 정도 0~1
  let pts = PATROL, spot = null, sure = false, peek = 0, skip = 0, route = [], leg = 0, dir = 1, wait = 0, t = 0, last = null, blind = 9, known = false, wasBox = false, planT = 0, base = 0, wind = 0, idle = 0, job = 0, told = false;
  const to = (p) => { route = nav.plan([g.x, g.z], p); };
  const set = (st) => { if (g.st === st) return; g.st = st; t = 0; route = []; wait = 0; idle = 0; g.idle = ''; g.carry = false; if (st !== 'chase') wind = 0; onState?.(st); };
  function reset(goal) { // goal(지킬 물가) 앞뒤를 오가며 순찰
    let c = 0; PATROL.forEach((p, i) => { if (hypot(p[0] - goal[0], p[1] - goal[1]) < hypot(PATROL[c][0] - goal[0], PATROL[c][1] - goal[1])) c = i; }); pts = POSTS[post] || PATROL.slice(max(0, c - (lv.beat || BEAT)), c + (lv.beat || BEAT) + 1);
    leg = (Math.random() * (pts.length - 1)) | 0; dir = 1; [g.x, g.z] = pts[leg]; const n = pts[leg + 1]; g.yaw = atan2(-(n[0] - g.x), -(n[1] - g.z));
    Object.assign(g, { st: 'patrol', sus: 0, odd: 0, exposed: false, speed: 0, range: lv.range, half: G.half, idle: '', carry: false }); route = []; wind = idle = job = 0; wait = 0; t = 0; last = null; blind = 9; skip = 0; known = wasBox = false; look();
  }
  /* 둘레의 가리는 것. 순찰 중에는 CALM_Z 남쪽을 안 봄 */
  function look() { g.near = around([g.x, g.z], G.chaseRange); g.near.calm = post !== lv.stair && (g.st === 'patrol' || g.st === 'check') ? CALM_Z : null; }
  const face = (yaw, dt, k) => { const d = wrap(yaw - g.yaw); g.yaw = wrap(g.yaw + max(-k * dt, min(k * dt, d))); return abs(d); };
  /* 길을 따라 한 걸음. 다 왔으면 true */
  function walk(v, dt, k = 5, sway = 0) {
    let left = v * dt; g.speed = v;
    while (route.length) {
      const [x, z] = route[0], dx = x - g.x, dz = z - g.z, d = hypot(dx, dz); if (d < 0.05) { route.shift(); continue; }
      const off = face(atan2(-dx, -dz) + sway, dt, k); if (off > 1.2) left *= 0.25; const s = min(left, d); g.x += (dx / d) * s; g.z += (dz / d) * s; return s >= d && route.length === 1 ? (route = [], true) : false;
    }
    g.speed = 0; return true;
  }
  /* 나를 기준으로 어느 눈인가: front 앞 부채꼴 · side 옆눈 · back 바로 옆·등 뒤 기척 · '' 안 보임 */
  const zoneOf = (a, d) => { const w = abs(wrap(a - g.yaw)); return w <= g.half ? 'front' : d < G.back ? 'back' : w <= max(G.side, g.half) && d < g.range * G.sideR ? 'side' : ''; };
  /* 부채꼴 안에 보이나 (me.box = 낮은 것 뒤에도 숨음). 바로 옆·등 뒤 G.back m 안도 기척으로 앎 */
  function sees(me) {
    const dx = me.x - g.x, dz = me.z - g.z, d = hypot(dx, dz); if (d > g.range || d < 0.01) return d < 0.01;
    const a = atan2(-dx, -dz); if (!zoneOf(a, d)) return false; return reach(g.near, [g.x, g.z], a, d, me.box) > d - 0.35;
  }
  function next() { // 순찰: 다음 갈 곳
    if (leg + dir < 0 || leg + dir >= pts.length) dir = -dir; leg += dir; to(pts[leg]);
  }
  /* 소리·동료의 외침: 그쪽을 보러 감 */
  function hear(p, words = SAY.hear) { if (g.st === 'chase' || g.st === 'search' || BLIND.has(g.st)) return; last = [...p]; g.sus = max(g.sus, 0.4); set('ask'); say(pick(words)); }
  /* 뛰는 소리가 들리나 (벽 너머는 가까이서만) */
  const hears = (me, d) => me.run && !(g.near.calm && me.z > g.near.calm) && d < G.noise && (d < G.noise * G.wall || reach(g.near, [g.x, g.z], atan2(-(me.x - g.x), -(me.z - g.z)), d) > d - 0.35);
  /* 📦 등 뒤에서 상자를 씌울 수 있나 · 씌움 · 동료가 당하는 걸 봄(바로 '!') */
  const open = (me) => { const dx = me.x - g.x, dz = me.z - g.z; return g.st !== 'chase' && g.st !== 'covered' && hypot(dx, dz) < COVER.reach && abs(wrap(atan2(-dx, -dz) - g.yaw)) > G.side; };
  function cover() { set('covered'); g.sus = g.odd = 0; g.exposed = false; g.speed = 0; base = g.yaw; say(pick(SAY.cover)); }
  function alarm(p, words = SAY.friend) { if (g.st === 'chase' || BLIND.has(g.st)) return; last = [...p]; blind = 0; g.sus = 1; planT = 0; set('chase'); say(pick(words)); }
  /* 던진 것에 맞음: 물고기(p에 떨어짐)면 주워서 물가로, 아니면 와사비 */
  function toss(p) { if (g.st === 'covered') return; g.sus = g.odd = 0; g.exposed = known = false; g.speed = 0; if (p) { set('fetch'); job = 0; to(p); say(pick(SAY.fish)); } else { set('sting'); base = g.yaw; say(pick(SAY.sting)); } }
  const lose = (words) => { blind = 9; set('search'); g.sus = 0.6; base = g.yaw; if (words) say(pick(words)); };
  function fetch(dt) { // job 0 주우러 감 · 1 줍는 중 · 2 물가로 · 3 놓아주는 중
    if (job === 0 && (walk(G.look, dt) || t > 4)) { job = 1; wait = TOSS.pick; } else if (job === 1 && (wait -= dt) <= 0) { job = 2; g.carry = true; const q = PATROL.reduce((a, b) => (hypot(b[0] - g.x, b[1] - g.z) < hypot(a[0] - g.x, a[1] - g.z) ? b : a)); to(q); }
    else if (job === 2 && (walk(G.look, dt) || t > TOSS.max)) { job = 3; wait = TOSS.free; base = waterYaw([g.x, g.z]); } else if (job === 3) { face(base, dt, 6); if (wait > TOSS.free / 2 && wait - dt <= TOSS.free / 2) { g.carry = false; say(pick(SAY.bye)); } if ((wait -= dt) <= 0) set('patrol'); }
  }
  /* 저장한 곳에서 다시: 맡은 길에서 p와 가장 먼 점에 섬 (달아날 틈) */
  function away(p) { let b = 0; pts.forEach((q, i) => { if (hypot(q[0] - p[0], q[1] - p[1]) > hypot(pts[b][0] - p[0], pts[b][1] - p[1])) b = i; }); [g.x, g.z] = pts[leg = b]; look(); }
  /* 한 걸음. me = { x, z, box, moving, run, alert(경계 태세), smell(비린내 배수) } → 'caught' 또는 undefined */
  function update(dt, me) {
    if (g.st === 'covered') { t += dt; g.speed = 0; g.yaw = wrap(base + sin(t * 2.3) * 0.7); if (t < COVER.sec) return; last = [g.x, g.z]; blind = 9; set('search'); g.sus = 0.6; base = g.yaw; say(pick(SAY.free)); return; }
    if (BLIND.has(g.st)) { t += dt; g.speed = 0; g.exposed = known = false; wasBox = me.box; look(); if (g.st === 'fetch') fetch(dt); else if (g.st === 'sting') { g.yaw = wrap(base + sin(t * 3.1) * 0.5); if (t >= TOSS.sting) lose(SAY.lost); } else if (t >= PUFF.rest) lose(); return; }
    t += dt; g.speed = 0; const hot = g.st === 'chase' || g.st === 'search', k = 1 - Math.exp(-dt * 5); g.range += ((hot ? G.chaseRange : lv.range * (g.idle ? 0.6 : 1) + (me.alert ? ALERT.range : 0)) - g.range) * k; g.half += ((hot ? G.chaseHalf : G.half) - g.half) * k;
    look(); const see = sees(me), d = hypot(me.x - g.x, me.z - g.z), zone = zoneOf(atan2(-(me.x - g.x), -(me.z - g.z)), d), eye = lv.eye * (me.alert ? ALERT.eye : 1) * (me.smell || 1);
    if (me.box && !wasBox && g.st === 'chase') known = see || blind < 0.1; if (!me.box || g.st === 'patrol') known = false; wasBox = me.box; // 쫓기는 중에 눈앞에서 상자를 쓰면 안 속음
    g.exposed = see && (!me.box || me.moving || known);
    if (g.exposed) { blind = 0; last = [me.x, me.z]; g.sus = min(1, g.sus + dt / (zone === 'back' ? (lv.cover && !me.run && abs(wrap(atan2(-(me.x - g.x), -(me.z - g.z)) - g.yaw)) > G.side ? COVER.backT : G.backT) : (G.near + (G.far - G.near) * min(1, d / G.range)) * (zone === 'side' ? G.sideT : 1)) * (me.box ? G.boxed : 1) * (g.st === 'search' ? 2 : 1) * eye * (me.run ? G.runSeen : 1)); }
    else { blind += dt; if (g.st !== 'chase' && blind > G.hold) g.sus = max(0, g.sus - G.cool * dt); }
    skip = g.exposed ? 0 : skip - dt; const stay = see && zone !== 'side' && me.box && !g.exposed, fine = stay && beside(me.x, me.z, B.beside); // 가만히 있는 상자가 보임
    if (hot && fine && !known) { if (d < 3 && !told) { told = true; say(pick(SAY.fine)); } skip = B.skip; } if (g.exposed) told = false; // 쫓다가 벽 옆 상자를 봄: 그냥 짐이네
    const T = !stay || skip > 0 ? 0 : fine ? (d < B.close ? lv.lift || B.closeT : 0) : d < B.see ? B.open + B.perM * d : 0; g.odd = T ? min(1, g.odd + (dt * eye) / T) : max(0, g.odd - 0.3 * dt);

    if (g.st !== 'chase' && hears(me, d)) { // 👟 뛰는 소리: 가까우면 바로 '!', 멀면 '?'가 확 차고 그쪽으로
      blind = 0; const fresh = g.st === 'patrol' || g.st === 'check'; g.sus = d < G.loud ? 1 : max(g.sus, min(0.95, g.sus + (dt * eye) / G.noiseT)); last = [me.x, me.z]; if (g.sus < 1 && fresh) { hear(last, SAY.step); return; } if (g.st === 'ask') { wait = 0; if (t > 0.7) to(last); }
    }

    if (g.st === 'chase') {
      g.sus = 1; if (d < G.grab && (g.exposed || (blind < G.sense && !me.box))) { say(pick(SAY.grab)); return 'caught'; }
      if (blind < G.sense && !me.box) last = [me.x, me.z];
      if (t < G.startle) { face(atan2(-(last[0] - g.x), -(last[1] - g.z)), dt, 9); return; }
      if ((wind += dt) > PUFF.run) { set('puff'); base = g.yaw; say(pick(SAY.puff)); return; }
      if ((planT -= dt) <= 0) { planT = 0.3; to(last); }
      if (walk(G.chase, dt, 9) && blind > G.sense) { set('search'); g.sus = 0.85; base = g.yaw; say(pick(SAY.lost)); }
      return;
    }
    if (g.sus >= 1) { set('chase'); planT = 0; say(pick(SAY.chase)); return; }
    if (g.st === 'check') {
      if (!stay && hypot(me.x - spot[0], me.z - spot[1]) > 0.8) g.odd = 0.5; const D = hypot(spot[0] - g.x, spot[1] - g.z);
      if (D > 1.3 && t < 9) { if (!route.length) to(spot); walk(G.look, dt); return; }
      if (!peek) say(pick(SAY.box)); peek += dt; face(atan2(-(spot[0] - g.x), -(spot[1] - g.z)), dt, 6); if (peek < B.peek) return;
      const here = me.box && hypot(me.x - spot[0], me.z - spot[1]) < 0.8; g.odd = g.sus = 0; if (here && D < 1.8 && ((lv.lift && sure) || !beside(me.x, me.z, B.beside))) { say(pick(SAY.lift)); return 'caught'; }
      say(pick(here ? SAY.fine : SAY.none)); skip = B.skip; set('patrol'); return;
    }
    if (g.odd >= 1 || (g.st === 'ask' && stay && d < 2.6 && skip <= 0)) { sure = g.odd >= 1; spot = [me.x, me.z]; peek = 0; g.odd = 1; set('check'); return; }
    if (g.st === 'search') {
      if (wait > 0) { wait -= dt; face(base + sin(t * 2.6) * 1.1, dt, 4); }
      else if (!route.length) { if (t > G.searchT) { set('patrol'); say(pick(SAY.give)); return; } const a = Math.random() * 2 * PI, r = 2.5 + Math.random() * 3.5, c = last || [g.x, g.z], p = [c[0] + cos(a) * r, c[1] + sin(a) * r]; if (!nav.solid(...p)) to(p); }
      else if (walk(G.search, dt)) { wait = 0.9; base = g.yaw; }
      return;
    }
    if (g.st === 'patrol') {
      if (g.sus > G.ask && last) { set('ask'); say(pick(SAY.ask)); return; }
      if (idle > 0) { idle -= dt; face(base, dt, 3); if (idle <= 0) { g.idle = ''; next(); } return; }
      if (wait > 0) { wait -= dt; face(base + sin((1.8 - wait) * 3.4) * 0.95, dt, 2.6); if (wait <= 0) next(); return; }
      if (!route.length) next(); if (walk(G.walk * lv.walk * (me.alert ? ALERT.walk : 1), dt, 3.4, sin(t * 1.3) * 0.28)) { if ((leg === 0 || leg === pts.length - 1) && lv.rest && !me.alert) { idle = (post === lv.stair && lv.stairRest) || lv.rest; g.idle = Math.random() < 0.5 ? 'yawn' : 'view'; base = post === lv.stair ? g.yaw : waterYaw([g.x, g.z]); say(g.idle === 'yawn' ? SAY.rest[0] : pick(SAY.rest.slice(1))); } else if (Math.random() < 0.5) { wait = 1.8; base = g.yaw; } } return;
    }
    // ask: 잠깐 쳐다봄 → 본 곳까지 다가감 → 둘러봄 → 돌아감
    if (g.exposed && t > 0.7) to(last);
    if (t < 0.7) { face(atan2(-(last[0] - g.x), -(last[1] - g.z)), dt, 6); return; }
    if (wait > 0) { wait -= dt; face(base + sin((2 - wait) * 3) * 0.7, dt, 3); if (g.exposed) wait = 0; else if (wait <= 0) { say(pick(SAY.none)); g.sus = 0; set('patrol'); } return; }
    if (!route.length && hypot(last[0] - g.x, last[1] - g.z) > 0.8) to(last); if (walk(G.look, dt)) { wait = 2; base = g.yaw; }
  }
  return { g, reset, update, hear, open, cover, toss, alarm, away, sees, get known() { return known; } };
}
