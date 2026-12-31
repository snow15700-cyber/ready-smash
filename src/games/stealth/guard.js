// 📦 잠입 낚시 — 경비 한 명의 머릿속 (docs/dev/stealth-fishing.md 2장). three 없음: 자리·방향·'?'만 계산하고 모양은 look.js
// patrol 순찰 → ask '?' 멈춰 보고 다가옴 → chase '!' 추격 → search 놓치고 둘레 뒤지기 → patrol
import { BEAT, DETOUR, GUARD as G, PATROL, SAY } from './rules.js';
import { around, reach } from './sight.js';

const { hypot, atan2, sin, cos, min, max, abs, PI } = Math, wrap = (a) => atan2(sin(a), cos(a)), pick = (L) => L[(Math.random() * L.length) | 0];
/* nav = PLAZA.nav · say(글) · onState(새 상태) */
export function createGuard({ nav, say, onState }) {
  const g = { x: 0, z: 0, yaw: 0, st: 'patrol', sus: 0, exposed: false, speed: 0, range: G.range, half: G.half, near: null };
  let lo = 0, hi = PATROL.length - 1, route = [], leg = 0, dir = 1, side = null, wait = 0, t = 0, last = null, blind = 9, known = false, wasBox = false, planT = 0, spots = 0, base = 0, saidBox = false;
  const to = (p) => { route = nav.plan([g.x, g.z], p); };
  const set = (st) => { if (g.st === st) return; g.st = st; t = 0; route = []; wait = 0; onState?.(st); };
  function reset(goal) { // goal(지킬 물가) 앞뒤를 오가며 순찰
    let c = 0; PATROL.forEach((p, i) => { if (hypot(p[0] - goal[0], p[1] - goal[1]) < hypot(PATROL[c][0] - goal[0], PATROL[c][1] - goal[1])) c = i; }); lo = max(0, c - BEAT); hi = min(PATROL.length - 1, c + BEAT);
    leg = lo + ((Math.random() * (hi - lo)) | 0); dir = 1; side = null; [g.x, g.z] = PATROL[leg]; const n = PATROL[leg + 1]; g.yaw = atan2(-(n[0] - g.x), -(n[1] - g.z));
    Object.assign(g, { st: 'patrol', sus: 0, exposed: false, speed: 0, range: G.range, half: G.half }); route = []; wait = 0; t = 0; last = null; blind = 9; known = wasBox = saidBox = false; g.near = around([g.x, g.z], G.chaseRange);
  }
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
  /* 부채꼴 안에 보이나 (me.box = 낮은 것 뒤에도 숨음) */
  function sees(me) {
    const dx = me.x - g.x, dz = me.z - g.z, d = hypot(dx, dz); if (d > g.range || d < 0.01) return d < 0.01;
    const a = atan2(-dx, -dz); if (abs(wrap(a - g.yaw)) > g.half) return false; return reach(g.near, [g.x, g.z], a, d, me.box) > d - 0.35;
  }
  function next() { // 순찰: 다음 갈 곳
    if (side) { side.i += side.d; if (side.i >= side.p.length) { side.i = side.p.length - 2; side.d = -1; } if (side.i < 0) side = null; else return to(side.p[side.i]); }
    else if (leg === DETOUR.from && Math.random() < DETOUR.odds) { side = { p: DETOUR.pts, i: 0, d: 1 }; return to(side.p[0]); }
    if (leg + dir < lo || leg + dir > hi) dir = -dir; leg += dir; to(PATROL[leg]);
  }
  /* 한 걸음. me = { x, z, box, moving } → 'caught' 또는 undefined */
  function update(dt, me) {
    t += dt; g.speed = 0; const hot = g.st === 'chase' || g.st === 'search', k = 1 - Math.exp(-dt * 5); g.range += ((hot ? G.chaseRange : G.range) - g.range) * k; g.half += ((hot ? G.chaseHalf : G.half) - g.half) * k;
    g.near = around([g.x, g.z], G.chaseRange); const see = sees(me), d = hypot(me.x - g.x, me.z - g.z);
    if (me.box && !wasBox && g.st === 'chase') known = see || blind < 0.25; if (!me.box || g.st === 'patrol') known = false; wasBox = me.box; // 쫓기는 중에 눈앞에서 상자를 쓰면 안 속음
    g.exposed = see && (!me.box || me.moving || known);
    if (g.exposed) { blind = 0; last = [me.x, me.z]; g.sus = min(1, g.sus + (dt / (G.near + (G.far - G.near) * min(1, d / G.range))) * (me.box ? G.boxed : 1) * (g.st === 'search' ? 2 : 1)); }
    else { blind += dt; if (g.st !== 'chase' && blind > G.hold) g.sus = max(0, g.sus - G.cool * dt); }

    if (g.st === 'chase') {
      g.sus = 1; if (d < G.grab && (g.exposed || (blind < G.sense && !me.box))) { say(pick(SAY.grab)); return 'caught'; }
      if (blind < G.sense && !me.box) last = [me.x, me.z];
      if (t < G.startle) { face(atan2(-(last[0] - g.x), -(last[1] - g.z)), dt, 9); return; }
      if ((planT -= dt) <= 0) { planT = 0.3; to(last); }
      if (walk(G.chase, dt, 9) && blind > G.sense) { set('search'); g.sus = 0.85; spots = 0; base = g.yaw; say(pick(SAY.lost)); }
      return;
    }
    if (g.sus >= 1) { set('chase'); planT = 0; say(pick(SAY.chase)); return; }
    if (g.st === 'search') {
      if (wait > 0) { wait -= dt; face(base + sin(t * 2.6) * 1.1, dt, 4); }
      else if (!route.length) { if (t > G.searchT) { side = null; set('patrol'); say(pick(SAY.give)); return; } const a = Math.random() * 2 * PI, r = 2.5 + Math.random() * 3.5, c = last || [g.x, g.z], p = [c[0] + cos(a) * r, c[1] + sin(a) * r]; if (!nav.solid(...p)) to(p); }
      else if (walk(G.search, dt)) { wait = 0.9; base = g.yaw; spots++; }
      return;
    }
    if (g.st === 'patrol') {
      if (g.sus > G.ask && last) { set('ask'); saidBox = false; say(pick(SAY.ask)); return; }
      if (wait > 0) { wait -= dt; face(base + sin((1.8 - wait) * 3.4) * 0.95, dt, 2.6); if (wait <= 0) next(); return; }
      if (!route.length) next(); if (walk(G.walk, dt, 3.4, sin(t * 1.3) * 0.28) && Math.random() < 0.5) { wait = 1.8; base = g.yaw; } return;
    }
    // ask: 잠깐 쳐다봄 → 본 곳까지 다가감 → 둘러봄 → 돌아감
    if (g.exposed && t > 0.7) to(last);
    if (t < 0.7) { face(atan2(-(last[0] - g.x), -(last[1] - g.z)), dt, 6); return; }
    if (wait > 0) { wait -= dt; face(base + sin((2 - wait) * 3) * 0.7, dt, 3); if (g.exposed) wait = 0; else if (wait <= 0) { say(pick(SAY.none)); g.sus = 0; side = null; set('patrol'); } return; }
    if (me.box && see && !g.exposed && d < 2.6) { if (!saidBox) { saidBox = true; say(pick(SAY.box)); } wait = 2; base = atan2(-(me.x - g.x), -(me.z - g.z)); route = []; return; } // 가만히 있는 상자 앞에서 멈춰 섬
    if (!route.length && hypot(last[0] - g.x, last[1] - g.z) > 0.8) to(last); if (walk(G.look, dt)) { wait = 2; base = g.yaw; }
  }
  return { g, reset, update, get known() { return known; } };
}
