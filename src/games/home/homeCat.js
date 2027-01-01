// 🐱 우리 집 고양이들 (docs/dev/home.md 6-6) — ♥6 고양이 전부가 내 집 안에 삶 (12/19 사용자: 여러 마리 · 전부)
//  · 돌아다니기(앉기·식빵) · 침대·소파·러그 위에 올라가 자기 · 쓰다듬기(손님도)
//  · 서로 겹치지 않기(12/19 사용자 — 붙어 있어도 되지만 겹쳐서 깜빡이면 안 됨):
//      ① 쉴 자리를 고를 때 다른 고양이의 지금 자리·가는 자리에서 SPACE(0.5m) 넘게 떨어진 곳만 (같은 가구 위도 서로 다른 칸)
//      ② 걸어가다 다른 고양이 가까이 지나가면 옆으로 살짝 비켜 감 (그림만 — 도착 자리는 그대로)
//  · 모형 = 새 고양이를 한꺼번에 그림(cats/catHerd.js). 바닥에서 쉴 땐 그루밍 같은 딴짓(catIdle.js), 침대·소파에선 꾹꾹이 뒤 잠 — 둘 다 화면마다(채널로 안 보냄)
//  · 주인 화면이 정함(auth): 다음 할 일(goal)을 고르면 onGoal(id, goal) → 집 채널 'cat'으로 손님에게. 손님 화면은 받은 goal로 같은 길을 걸음
//  · goal = { x, z, y(올라간 높이 · 바닥 0), p: 'sit'|'loaf'|'belly', a(바라볼 방향), gx, gz(올라가기 전 바닥 자리), d?(하는 일 DOS) }
//      d 없음 = 그냥 쉬기 · perch = 딱딱한 곳에 올라앉기 · high = 높은 곳(올려다보다가 뛰고, 위에서 내려다봄) · tank = 수조 물고기 노리기 · fire = 벽난로 앞 · greet = 집에 온 주인 마중
//      ⚠️ 옛 화면은 d를 몰라 p만 봄(올라가 앉기·자기는 그대로 보임) → p는 늘 세 가지 중 하나로
//  · 방 불을 끄면 하나둘 잠들고, 켜면 기지개 · 자다가 일어나 갈 때도 기지개
import * as THREE from 'three';
import { CAT_IDS, makeZzz } from '../cats/models.js';
import { makeHerd } from '../cats/catHerd.js';
import { LEN, hopAt } from '../cats/newCat.js';
import { idle } from '../cats/catIdle.js';
import { does } from '../cats/follow.js';
import { FURN_BY_ID } from './homeDeco.js';
import { TOWER_TOP } from '../npc/neighborFurnPlaza.js';

const SCALE = 0.75, SPEED = 0.85, SPACE = 0.5, PASS = 0.42;
// 올라가 자는 가구 → 윗면 높이 (m) · 가장자리에서 안쪽으로 비킬 만큼(m)
export const NAP_TOP = { bed: 0.56, sofa: 0.46, rug: 0.03, furRug: 0.07 };
const NAP_PAD = { bed: 0.25, sofa: 0.3, rug: 0.25, furRug: 0.25 };
export const CAT_POSES = ['sit', 'loaf', 'belly'];
export const DOS = ['perch', 'high', 'tank', 'fire', 'greet'];
// 올라앉는 가구 → 자리 { at: [[x, z]…] 가구 기준(앞 = +z), y 윗면, p, d, front = 앞에서만 오름(등받이가 있음) · 앞 자리까지 거리 }
const SEATS = {
  chair: { at: [[0, 0.04]], y: 0.5, p: 'loaf', front: 0.55 }, paddleChair: { at: [[0, 0.06]], y: 0.51, p: 'loaf', front: 0.8 }, rockingChair: { at: [[0, 0.06]], y: 0.47, p: 'loaf', front: 0.8 },
  ppTable: { at: [[-0.34, 0.1], [0.34, -0.1]], y: 0.42, p: 'sit', d: 'perch' },
  deskB: { at: [[0.2, 0]], y: 0.67, p: 'sit', d: 'high' }, drawers: { at: [[0, 0]], y: 0.895, p: 'sit', d: 'high' }, firewood: { at: [[0, 0]], y: 0.68, p: 'sit', d: 'high' },
  catTower: { at: [[0, 0]], y: TOWER_TOP, p: 'belly', d: 'high' }, // 고양이 집사의 캣타워: 올려다보고 뛰어올라 맨 위에서 잠
};
const TANKS = { tank: [0], tankBig: [-0.4, 0.4] }; // 수조 앞에 서는 자리 x
const FIRE = [[0, 0.85], [-0.55, 0.75], [0.55, 0.75]]; // 벽난로 앞에 모이는 자리
const LOOK_UP = 0.7, WAKE = 2.8, RUN = 2.3, GREET_MAX = 3, GREET_GAP = 45; // 뛰기 전 올려다보기 · 기지개(초) · 마중 달리기(m/s) · 마중 마릿수 · 다시 마중할 때까지(초)
const rnd = (a, b) => a + Math.random() * (b - a);

// o = { scene, camera, rules() → 걷기 규칙, items() → 놓인 가구, auth(주인 화면), onGoal(id, goal), start: [x, z],
//       here() → 내가 집 안에 보이나, dark() → 방 불이 꺼졌나, lit(가구) → 벽난로가 켜졌나 }
export function createHomeCats(o) {
  const cats = new Map(); // id → 한 마리
  // 💗 (쓰다듬기) — 그림 하나를 같이 씀
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const cx = cv.getContext('2d'); cx.font = '72px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('💗', 48, 52);
  const heartTex = new THREE.CanvasTexture(cv);
  let was = null, seen = false, greetT = -99, greetAt = 0, sweepT = 0; // was = 방 불이 꺼져 있었나 · seen = 내가 집 안에 있었나
  let herd = null; // 고양이가 처음 생길 때 만듦

  function make(id, wear, i) {
    if (!herd) { herd = makeHerd(CAT_IDS.length); herd.group.name = 'homeCats'; o.scene.add(herd.group); }
    const b = herd.add(id), zz = makeZzz(); b.scale = SCALE; b.wear = wear || {}; zz.scale.multiplyScalar(SCALE); zz.visible = false; o.scene.add(zz);
    const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, depthWrite: false, transparent: true }));
    heart.scale.set(0.28, 0.28, 1); heart.visible = false; o.scene.add(heart);
    // 처음 자리: 문 앞 둘레에 한 마리씩 떨어뜨려 (안 겹치게)
    const a = i * 1.3, s = o.rules().nearest(o.start[0] + Math.cos(a) * (0.7 + i * 0.25), o.start[1] + Math.sin(a) * (0.7 + i * 0.25)) || o.start;
    return { id, b, zz, n: CAT_IDS.indexOf(id) + 1, restT: 0, wakeT: -9, runs: 0, heart, heartT: -9, x: s[0], z: s[1], y: 0, ox: 0, oz: 0, yaw: Math.random() * 6, path: [], pose: 'sit', goal: null, hop: null, side: null, petT: -9, nextT: i * 2.5, got: false };
  }
  function drop(c) {
    herd.remove(c.b); o.scene.remove(c.zz); c.zz.material.map.dispose(); c.zz.material.dispose(); o.scene.remove(c.heart);
    c.heart.material.dispose();
    cats.delete(c.id);
  }
  // 고양이 목록 바꾸기 [{ id, wear }] — 있던 고양이는 그대로(옷만), 없어진 고양이는 치움
  function set(list) {
    const keep = new Set();
    (list || []).forEach((info, i) => {
      if (!info?.id || keep.has(info.id)) return;
      keep.add(info.id);
      const c = cats.get(info.id);
      if (c) c.b.wear = info.wear || {};
      else cats.set(info.id, make(info.id, info.wear, cats.size));
    });
    for (const c of [...cats.values()]) if (!keep.has(c.id)) drop(c);
  }

  // 다른 고양이들이 차지한 자리 (지금 자리 + 가는 자리, 높이 같이)
  const taken = (me) => [...cats.values()].filter((c) => c !== me).flatMap((c) => [[c.x, c.z, c.y], ...(c.goal ? [[c.goal.x, c.goal.z, c.goal.y]] : [])]).concat(o.busy?.() || []); // busy = 🪑 내가 앉거나 누운 자리
  const free = (x, z, y, list) => list.every(([ax, az, ay]) => Math.abs(ay - y) > 0.25 || Math.hypot(ax - x, az - z) >= SPACE);

  function routeTo(c, gx, gz) {
    const R = o.rules(), to = R.nearest(gx, gz), from = R.nearest(c.x, c.z);
    if (!to || !from) return [];
    return R.route(from, to) || [to];
  }
  // 새 할 일 (주인 화면이 고르거나, 손님 화면이 받음) · snap = 그 자리에 바로 (처음 받은 것)
  function setGoal(c, goal, snap = false) {
    const slept = c.pose === 'belly' && !c.path.length && !c.hop && goal.d !== 'greet';
    c.goal = goal;
    if (snap || !c.got) {
      c.got = true;
      c.x = goal.x; c.z = goal.z; c.y = goal.y; c.yaw = goal.a; c.pose = goal.p; c.path = []; c.hop = null;
      c.side = goal.y > 0.1 ? [goal.gx, goal.gz] : null;
      return;
    }
    c.hop = null; if (slept) c.wakeT = performance.now() / 1000; // 자다가 일어남 → 기지개 켜고 감
    if (c.y > 0.1 && c.side) { c.hop = { from: [c.x, c.z, c.y], to: [c.side[0], c.side[1], 0], t: 0, then: 'walk' }; c.side = null; return; } // 가구에서 먼저 내려옴
    c.y = 0; // 러그 위였으면 바닥으로
    c.path = routeTo(c, goal.gx, goal.gz);
  }
  // 가구 위 빈 칸 (가장자리에서 안쪽으로 · 다른 고양이와 SPACE 넘게) | null
  function napSpot(it, others) {
    const d = FURN_BY_ID[it.f], top = NAP_TOP[it.f], pad = NAP_PAD[it.f];
    const sw = it.r % 2 ? d.d : d.w, sd = it.r % 2 ? d.w : d.d, hx = Math.max(0, sw / 2 - pad), hz = Math.max(0, sd / 2 - pad);
    const R = o.rules();
    for (let k = 0; k < 10; k++) {
      const x = it.x + rnd(-hx, hx), z = it.z + rnd(-hz, hz);
      if (!free(x, z, top, others)) continue;
      if (top < 0.1) { if (R.ok(x, z)) return { x, z, y: top, gx: x, gz: z }; continue; } // 러그 = 걸을 수 있는 바닥
      const side = R.nearest(x, z); // 침대·소파 = 옆 바닥까지 걸어가서 폴짝
      if (side) return { x, z, y: top, gx: side[0], gz: side[1] };
    }
    return null;
  }
  // 가구 기준 [x, z] → 방 안 자리 · 가구 앞 방향
  const spotOf = (it, x, z) => { const q = it.obj?.position || it, r = (it.r * Math.PI) / 2, s = Math.sin(r), k = Math.cos(r); return [q.x + k * x + s * z, q.z - s * x + k * z]; };
  const shuffle = (l) => l.map((v) => [Math.random(), v]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);
  function seatGoal(it, others) { // 의자·탁자·책상·서랍장·장작 위
    const S = SEATS[it.f], R = o.rules(), r = (it.r * Math.PI) / 2;
    for (const [x, z] of shuffle(S.at)) {
      const [px, pz] = spotOf(it, x, z), f = S.front ? spotOf(it, 0, S.front) : [px, pz], side = R.nearest(f[0], f[1]);
      if (!free(px, pz, S.y, others) || !side || Math.hypot(side[0] - f[0], side[1] - f[1]) > (S.front ? 0.35 : 1.1)) continue; // 앞이 막힌 의자 · 너무 멀리서 뛰어야 하는 곳은 X
      if (it.f === 'deskB' && o.items().some((q) => q.t && Math.hypot(q.x - px, q.z - pz) < 0.45)) continue; // 책상 위 액자 자리
      return { x: px, z: pz, y: S.y, p: S.p, ...(S.d ? { d: S.d } : null), a: r + rnd(-0.4, 0.4), gx: side[0], gz: side[1], stay: rnd(15, 30) };
    }
    return null;
  }
  function floorGoal(it, at, others, g) { // 가구 앞 바닥 (수조·벽난로)
    const R = o.rules();
    for (const [x, z] of at) {
      const [px, pz] = spotOf(it, x, z), n = R.nearest(px, pz);
      if (n && Math.hypot(n[0] - px, n[1] - pz) < 0.25 && free(px, pz, 0, others)) return { x: px, z: pz, y: 0, gx: n[0], gz: n[1], ...g };
    }
    return null;
  }
  function napGoal(it, others) {
    if (it.f === 'fireplace') return floorGoal(it, FIRE, others, { p: Math.random() < 0.75 ? 'belly' : 'loaf', d: 'fire', a: (it.r * Math.PI) / 2 + Math.PI + rnd(-1.2, 1.2), stay: rnd(30, 50) });
    const s = napSpot(it, others); return s && { ...s, p: Math.random() < 0.6 ? 'belly' : 'loaf', a: rnd(-3, 3), stay: rnd(25, 45) };
  }
  const first = (l, f) => { for (const it of shuffle(l)) { const g = f(it); if (g) return g; } return null; };
  // 주인 화면: 다음에 할 일 — 35% 자기(침대·소파·러그·켜진 벽난로 앞) · 22% 가구에 올라앉기 · 13% 수조 구경 · 나머지(또는 자리가 없으면) 집 안 아무 곳(20%는 주인 옆) 앉기·식빵. 방 불이 꺼졌으면 모두 잠
  function pick(c, me) {
    const R = o.rules(), others = taken(c), all = o.items().filter((it) => it.obj && FURN_BY_ID[it.f]), dark = !!o.dark?.(), k0 = dark ? 0 : Math.random();
    let goal = null;
    if (k0 < 0.15) goal = first(all.filter((it) => it.f === 'catTower'), (it) => seatGoal(it, others)); // 캣타워를 가장 좋아함
    if (goal) goal.stay = rnd(30, 50);
    else if (k0 < 0.35) goal = first(all.filter((it) => NAP_TOP[it.f] != null || (it.f === 'fireplace' && o.lit?.(it))), (it) => napGoal(it, others));
    else if (k0 < 0.57) goal = first(all.filter((it) => SEATS[it.f]), (it) => seatGoal(it, others));
    else if (k0 < 0.7) goal = first(all.filter((it) => TANKS[it.f] && it.obj.userData.fishN), (it) => floorGoal(it, shuffle(TANKS[it.f]).map((x) => [x, 0.52]), others, { p: 'sit', d: 'tank', a: (it.r * Math.PI) / 2 + Math.PI, stay: rnd(14, 24) }));
    for (let k = 0; !goal && k < 12; k++) {
      const [x0, z0, x1, z1] = R.bounds, near = me && k < 4 && Math.random() < 0.2;
      const p = R.nearest(near ? me.x + rnd(-0.9, 0.9) : rnd(x0, x1), near ? me.z + rnd(-0.9, 0.9) : rnd(z0, z1));
      if (!p || !free(p[0], p[1], 0, others) || (me && Math.hypot(me.x - p[0], me.z - p[1]) < 0.45)) continue;
      goal = { x: p[0], z: p[1], y: 0, p: Math.random() < 0.55 ? 'sit' : 'loaf', a: near ? Math.atan2(me.x - p[0], me.z - p[1]) : rnd(-3, 3), gx: p[0], gz: p[1], stay: rnd(8, 16) };
    }
    if (!goal) return; // 빈 자리가 없음 → 그대로 쉼 (다음에 다시)
    if (dark) { goal.p = 'belly'; delete goal.d; goal.stay = rnd(60, 120); }
    give(c, goal);
  }
  function give(c, goal) {
    goal.y = Math.round(goal.y * 100) / 100;
    setGoal(c, goal); c.it = null;
    if (goal.y > 0.1) { const on = o.items().filter((it) => it.obj && (SEATS[it.f] || NAP_TOP[it.f] > 0.1)).sort((a, b) => Math.hypot(a.x - goal.x, a.z - goal.z) - Math.hypot(b.x - goal.x, b.z - goal.z))[0]; if (on) c.it = { q: on, x: on.x, z: on.z, r: on.r }; } // 올라간 가구 (치우면 내려옴)
    o.onGoal?.(c.id, goal);
  }
  // 💗 집에 온 주인 마중: 가까운 고양이 셋까지 꼬리 세우고 달려와 비빔 (내 고양이 창에서 '마중'을 끈 고양이는 X)
  function greetGoal(c, me, i) {
    const R = o.rules();
    for (let k = 0; k < 8; k++) { const a = i * 2.1 + k * 0.8, x = me.x + Math.sin(a) * 0.52, z = me.z + Math.cos(a) * 0.52; if (R.ok(x, z) && free(x, z, 0, taken(c))) { give(c, { x, z, y: 0, p: 'sit', d: 'greet', a: a + Math.PI + 0.9, gx: x, gz: z, stay: 4 }); return true; } }
    return false;
  }
  // 주인 화면에서 한꺼번에 정하는 일 (마중 · 불 끄기 · 가구 치움)
  function decide(t, me) {
    const here = o.here ? o.here() : true, dark = !!o.dark?.(), all = [...cats.values()];
    if (was !== null && dark !== was) for (const c of all) { // 💡 불 끄기 = 하나둘 자러 · 켜기 = 자던 고양이는 기지개 (화면마다, 같은 순간에 바뀜)
      if (!dark && c.pose === 'belly' && !c.path.length && !c.hop) { c.wakeT = t + c.n * 0.35; c.pose = 'sit'; }
      if (dark && c.pose === 'belly' && !c.path.length && !c.hop) c.nextT = t + rnd(60, 120); // 이미 자던 고양이는 그대로
      else if (dark || c.goal?.p === 'belly') c.nextT = t + (dark ? rnd(0.8, 7) : WAKE + c.n * 0.35 + rnd(1, 5));
    }
    was = dark;
    if (!o.auth) return;
    if (here && !seen) {
      for (const c of all) if (!c.got) { pick(c, me); c.got = true; c.nextT = t + (c.goal?.stay || 10); } // 처음엔 저마다 있던 곳(침대 위·수조 앞…)에서 시작
      if (t - greetT > GREET_GAP && !dark) greetAt = t + 0.9;
    }
    if (greetAt && t > greetAt && here) {
      greetAt = 0; greetT = t; let n = 0;
      for (const c of all.filter((q) => does(q.id, 'greet')).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))) { if (n >= GREET_MAX) break; c.runs = 0; if (greetGoal(c, me, n)) n++; }
    }
    seen = here;
    if (t > sweepT) { sweepT = t + 0.5; const items = o.items(); for (const c of all) if (c.it && (!items.includes(c.it.q) || c.it.q.x !== c.it.x || c.it.q.z !== c.it.z || c.it.q.r !== c.it.r)) { c.it = null; pick(c, me); } }
  }

  function tickOne(c, t, dt, me) {
    let pose = c.pose, moving = false, lift = 0;
    const petting = t - c.petT < 2.6;
    const waking = t >= c.wakeT - 0.1 && t < c.wakeT + WAKE, run = c.goal?.d === 'greet', L0 = c.b.look, aim = [0, 0, 0]; // aim = 고개
    if (o.auth && !petting && !waking && !c.path.length && !c.hop && t > c.nextT) { pick(c, me); c.nextT = t + (c.goal?.stay || 10) + 3; }
    const arrive = () => { c.pose = c.goal.p; c.yaw = c.goal.a; if (o.auth) c.nextT = t + (c.goal.stay || 10); };
    if (waking) pose = 'stretch';
    else if (c.hop && c.hop.t < 0) { // 높은 곳: 먼저 올려다봄
      c.hop.t += dt; pose = 'stand'; aim[0] = -0.38;
      let a = Math.atan2(c.hop.to[0] - c.x, c.hop.to[1] - c.z) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 8);
    } else if (c.hop) { // 폴짝 (올라가기·내려오기)
      c.hop.t += dt;
      const k = hopAt(c.hop.t), [ax, az, ay] = c.hop.from, [bx, bz, by] = c.hop.to;
      c.x = ax + (bx - ax) * k; c.z = az + (bz - az) * k; c.y = by > ay ? ay + (by - ay) * Math.sin((k * Math.PI) / 2) : by + (ay - by) * Math.cos((k * Math.PI) / 2); lift = Math.sin(k * Math.PI) * 0.25;
      if (Math.hypot(bx - ax, bz - az) > 0.01) { let a = Math.atan2(bx - ax, bz - az) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 16); }
      pose = 'hop';
      if (c.hop.t >= LEN.hop) {
        const then = c.hop.then; c.hop = null; c.y = by;
        if (then === 'walk' && c.goal) c.path = routeTo(c, c.goal.gx, c.goal.gz);
        else if (then === 'rest' && c.goal) arrive();
      }
    } else if (c.path.length && !petting) {
      const [tx, tz] = c.path[0], dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d < 0.03) c.path.shift();
      else { const s = Math.min(d, (run ? RUN : SPEED) * dt); c.x += (dx / d) * s; c.z += (dz / d) * s; let a = Math.atan2(dx, dz) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 10); moving = true; }
      if (!c.path.length && c.goal) { // 바닥 자리에 닿음
        if (c.goal.y > 0.1) { c.hop = { from: [c.x, c.z, 0], to: [c.goal.x, c.goal.z, c.goal.y], t: c.goal.d === 'high' ? -LOOK_UP : 0, then: 'rest' }; c.side = [c.goal.gx, c.goal.gz]; }
        else if (Math.hypot(c.goal.x - c.x, c.goal.z - c.z) > 0.05) c.path = [[c.goal.x, c.goal.z]];
        else if (o.auth && run && me && Math.hypot(me.x - c.x, me.z - c.z) > 1.1 && c.runs < 2 && o.here?.() !== false) { c.runs++; if (!greetGoal(c, me, c.n)) arrive(); } // 그사이 걸어갔으면 두 번까지 따라감
        else { c.y = c.goal.y; arrive(); if (run) { c.heartT = t; c.heart.visible = true; o.onGreet?.(c.id); } }
      }
      pose = moving ? (run ? 'come' : 'walk') : c.pose;
    }
    if (petting) pose = 'pet';
    // ② 걸어가는 고양이만: 다른 고양이 PASS 안이면 옆으로 비켜 감 (그림만 · 벽 안쪽일 때만) — 쉬는 고양이는 안 밀림
    let wx = 0, wz = 0;
    if (moving && c.y < 0.1) for (const q of cats.values()) {
      if (q === c || Math.abs(q.y - c.y) > 0.25) continue;
      const ex = (c.x + c.ox) - (q.x + q.ox), ez = (c.z + c.oz) - (q.z + q.oz), e = Math.hypot(ex, ez);
      if (e < PASS) { const k = (PASS - e) / PASS; wx += (e > 1e-3 ? ex / e : Math.cos(c.yaw + 1.57)) * k; wz += (e > 1e-3 ? ez / e : Math.sin(c.yaw + 1.57)) * k; }
    }
    const want = Math.min(PASS, Math.hypot(wx, wz) * PASS);
    const L = Math.hypot(wx, wz) || 1, tx = moving ? (wx / L) * want : 0, tz = moving ? (wz / L) * want : 0;
    c.ox += (tx - c.ox) * Math.min(1, dt * 6); c.oz += (tz - c.oz) * Math.min(1, dt * 6);
    if (!o.rules().ok(c.x + c.ox, c.z + c.oz)) { c.ox *= 0.5; c.oz *= 0.5; }
    // 그 자리에서 쉬는 동안의 몸짓
    let m = pose, zz = false;
    if (moving || c.hop || petting || waking || c.path.length) c.restT = t;
    else {
      const sec = t - c.restT, up = c.y > 0.1, d = c.goal?.d;
      if (up && !d && sec < 5 && t - c.wakeT > 12) m = 'knead'; // 침대·소파·의자에 올라오면 꾹꾹이부터 (막 깬 고양이는 X)
      else if (d === 'greet') m = sec < 4 ? 'rub' : 'sit';
      else if (d === 'tank') { // 물고기를 눈으로 좇음 → 엉덩이 실룩 → 두 발로 서서 유리 톡톡
        const u = sec % 11; m = u < 4.5 ? 'sit' : u < 6.4 ? 'hunt' : u < 9.5 ? 'claw' : 'sit';
        aim[0] = m === 'claw' ? -0.1 : -0.35; aim[1] = m === 'hunt' ? 0 : Math.sin(t * 0.9 + c.n) * 0.4;
      } else if (pose === 'belly') { m = Math.floor(sec / 15) % 2 && d !== 'high' && !o.dark?.() ? 'belly' : 'sleep'; zz = true; } // 쿨쿨 ↔ 뒹굴
      else { m = idle(pose, c.n, sec, c.b.now, false); if (d === 'high' && m === 'sit') { aim[0] = 0.16; aim[1] = Math.sin(t * 0.45 + c.n) * 0.5; } } // 높은 데서 내려다봄
    }
    for (let i = 0; i < 3; i++) L0[i] += (aim[i] - L0[i]) * Math.min(1, dt * 7);
    const b = c.b; b.x = c.x + c.ox; b.y = 0.05 + c.y; b.z = c.z + c.oz; b.lift = lift; b.yaw = c.yaw; b.play(m, t);
    c.zz.visible = zz; if (zz) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = m === 'belly' ? -0.1 : 0.12; c.zz.position.set(b.x + k * x + s * 0.2, b.y + 0.5 + Math.sin(t * 1.6) * 0.025, b.z - s * x + k * 0.2); }
    if (c.heart.visible) { const k = (t - c.heartT) / 1.3; c.heart.position.set(c.x, 0.05 + c.y + 0.7 + k * 0.4, c.z); c.heart.material.opacity = 1 - k; if (k >= 1) c.heart.visible = false; }
  }
  const box = new THREE.Box3();
  return {
    set,
    tick(t, dt, me) { if (cats.size) decide(t, me); for (const c of cats.values()) tickOne(c, t, dt, me); herd?.update(t, o.camera); },
    setGoal(id, goal, snap) { const c = cats.get(id); if (c) setGoal(c, goal, snap); },
    // 🪑 사람이 앉거나 누운 자리(pts)에 있던·가던 고양이는 다른 데로 (할 일을 정하는 주인 화면만)
    goNow: (id, k) => { const c = cats.get(id), it = o.items().filter((q) => q.f === k)[0]; if (!c || !it) return null; const g = SEATS[k] ? seatGoal(it, taken(c)) : TANKS[k] ? floorGoal(it, TANKS[k].map((x) => [x, 0.52]), taken(c), { p: 'sit', d: 'tank', a: (it.r * Math.PI) / 2 + Math.PI, stay: 20 }) : napGoal(it, taken(c)); if (g) { give(c, g); c.nextT = performance.now() / 1000 + 60; } return g; }, // 시험용
    shoo(pts, me) { if (!o.auth) return; const hit = (q) => q && q.y > 0.1 && pts.some(([x, z]) => Math.hypot(q.x - x, q.z - z) < 0.4); for (const c of cats.values()) if (hit(c) || hit(c.goal)) { pick(c, me); c.nextT = performance.now() / 1000 + (c.goal?.stay || 10) + 3; } },
    goals: () => [...cats.values()].filter((c) => c.goal).map((c) => [c.id, c.goal]),
    pos(id) { const c = cats.get(id); return c && { x: c.x, z: c.z, y: c.y }; },
    ids: () => [...cats.keys()],
    debug: () => [...cats.values()].map((c) => ({ id: c.id, x: +c.b.x.toFixed(2), z: +c.b.z.toFixed(2), y: +c.y.toFixed(2), now: c.b.now, walk: c.path.length > 0 || !!c.hop })),
    // 쓰다듬기 연출 (누가 쓰다듬든 — 2.6초 머리를 비빔, 그동안 걷기 멈춤)
    pet(id, t, faceX, faceZ) {
      const c = cats.get(id);
      if (!c) return;
      c.petT = t;
      if (faceX != null && c.y < 0.1) c.yaw = Math.atan2(faceX - c.x, faceZ - c.z);
      c.heartT = t + 0.6; setTimeout(() => { c.heart.visible = true; }, 600);
    },
    // 누른 곳의 고양이 id (가장 가까운 것) | null
    hit(ray) {
      let best = null, bd = 1e9;
      for (const c of cats.values()) {
        const { x, y, z } = c.b; box.min.set(x - 0.35, y - 0.05, z - 0.35); box.max.set(x + 0.35, y + 0.7, z + 0.35);
        const p = ray.ray.intersectBox(box, new THREE.Vector3());
        if (p) { const d = p.distanceTo(ray.ray.origin); if (d < bd) { bd = d; best = c.id; } }
      }
      return best;
    },
    dispose() { for (const c of [...cats.values()]) drop(c); herd?.dispose(); herd = null; heartTex.dispose(); },
  };
}
// 받은 'cat' 검사 → [id, goal] | null (cm 정수 · 자세 3가지)
export function cleanCatGoal(m, ids) {
  const I = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
  const x = I(m?.x, -3000, 3000), z = I(m?.z, -3000, 3000), y = I(m?.y, 0, 120), gx = I(m?.gx, -3000, 3000), gz = I(m?.gz, -3000, 3000), a = I(m?.a, -400, 400);
  if (!ids.includes(m?.c) || x == null || z == null || y == null || gx == null || gz == null || a == null || !CAT_POSES.includes(m.p)) return null;
  const d = DOS.includes(m.d) ? { d: m.d } : null;
  return [m.c, { ...d, x: x / 100, z: z / 100, y: y / 100, gx: gx / 100, gz: gz / 100, a: a / 100, p: m.p }];
}
export const packCatGoal = (id, g) => ({ c: id, x: Math.round(g.x * 100), z: Math.round(g.z * 100), y: Math.round(g.y * 100), gx: Math.round(g.gx * 100), gz: Math.round(g.gz * 100), a: Math.round(Math.atan2(Math.sin(g.a), Math.cos(g.a)) * 100), p: g.p, ...(g.d ? { d: g.d } : null) });
