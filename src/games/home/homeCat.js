// 🐱 우리 집 고양이들 (docs/dev/home.md 6-6) — ♥6 고양이 전부가 내 집 안에 삶 (12/19 사용자: 여러 마리 · 전부)
//  · 돌아다니기(앉기·식빵) · 침대·소파·러그 위에 올라가 자기 · 쓰다듬기(손님도)
//  · 서로 겹치지 않기(12/19 사용자 — 붙어 있어도 되지만 겹쳐서 깜빡이면 안 됨):
//      ① 쉴 자리를 고를 때 다른 고양이의 지금 자리·가는 자리에서 SPACE(0.5m) 넘게 떨어진 곳만 (같은 가구 위도 서로 다른 칸)
//      ② 걸어가다 다른 고양이 가까이 지나가면 옆으로 살짝 비켜 감 (그림만 — 도착 자리는 그대로)
//  · 모형 = 새 고양이를 한꺼번에 그림(cats/catHerd.js). 바닥에서 쉴 땐 그루밍 같은 딴짓(catIdle.js), 침대·소파에선 꾹꾹이 뒤 잠 — 둘 다 화면마다(채널로 안 보냄)
//  · 주인 화면이 정함(auth): 다음 할 일(goal)을 고르면 onGoal(id, goal) → 집 채널 'cat'으로 손님에게. 손님 화면은 받은 goal로 같은 길을 걸음
//  · goal = { x, z, y(올라간 높이 · 바닥 0), p: 'sit'|'loaf'|'belly', a(바라볼 방향), gx, gz(올라가기 전 바닥 자리) }
import * as THREE from 'three';
import { CAT_IDS, makeZzz } from '../cats/models.js';
import { makeHerd } from '../cats/catHerd.js';
import { LEN, hopAt } from '../cats/newCat.js';
import { idle } from '../cats/catIdle.js';
import { FURN_BY_ID } from './homeDeco.js';

const SCALE = 0.75, SPEED = 0.85, SPACE = 0.5, PASS = 0.42;
// 올라가 자는 가구 → 윗면 높이 (m) · 가장자리에서 안쪽으로 비킬 만큼(m)
export const NAP_TOP = { bed: 0.56, sofa: 0.46, rug: 0.03, furRug: 0.07 };
const NAP_PAD = { bed: 0.25, sofa: 0.3, rug: 0.25, furRug: 0.25 };
export const CAT_POSES = ['sit', 'loaf', 'belly'];
const rnd = (a, b) => a + Math.random() * (b - a);

// o = { scene, camera, rules() → 걷기 규칙, items() → 놓인 가구, auth(주인 화면), onGoal(id, goal), start: [x, z] }
export function createHomeCats(o) {
  const cats = new Map(); // id → 한 마리
  // 💗 (쓰다듬기) — 그림 하나를 같이 씀
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const cx = cv.getContext('2d'); cx.font = '72px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('💗', 48, 52);
  const heartTex = new THREE.CanvasTexture(cv);
  let herd = null; // 고양이가 처음 생길 때 만듦

  function make(id, wear, i) {
    if (!herd) { herd = makeHerd(CAT_IDS.length); herd.group.name = 'homeCats'; o.scene.add(herd.group); }
    const b = herd.add(id), zz = makeZzz(); b.scale = SCALE; b.wear = wear || {}; zz.scale.multiplyScalar(SCALE); zz.visible = false; o.scene.add(zz);
    const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: heartTex, depthWrite: false, transparent: true }));
    heart.scale.set(0.28, 0.28, 1); heart.visible = false; o.scene.add(heart);
    // 처음 자리: 문 앞 둘레에 한 마리씩 떨어뜨려 (안 겹치게)
    const a = i * 1.3, s = o.rules().nearest(o.start[0] + Math.cos(a) * (0.7 + i * 0.25), o.start[1] + Math.sin(a) * (0.7 + i * 0.25)) || o.start;
    return { id, b, zz, n: CAT_IDS.indexOf(id) + 1, restT: 0, heart, heartT: -9, x: s[0], z: s[1], y: 0, ox: 0, oz: 0, yaw: Math.random() * 6, path: [], pose: 'sit', goal: null, hop: null, side: null, petT: -9, nextT: i * 2.5, got: false };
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
    c.goal = goal;
    if (snap || !c.got) {
      c.got = true;
      c.x = goal.x; c.z = goal.z; c.y = goal.y; c.yaw = goal.a; c.pose = goal.p; c.path = []; c.hop = null;
      c.side = goal.y > 0.1 ? [goal.gx, goal.gz] : null;
      return;
    }
    c.hop = null;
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
  // 주인 화면: 다음에 할 일 — 35% 가구 위에서 자기(빈 칸이 있으면) · 나머지 집 안 아무 곳(20%는 주인 옆) 앉기·식빵
  function pick(c, me) {
    const R = o.rules(), others = taken(c), naps = o.items().filter((it) => NAP_TOP[it.f] != null && FURN_BY_ID[it.f]);
    let goal = null;
    if (naps.length && Math.random() < 0.35) {
      const it = naps[Math.floor(Math.random() * naps.length)], s = napSpot(it, others);
      if (s) goal = { ...s, p: Math.random() < 0.6 ? 'belly' : 'loaf', a: rnd(-3, 3), stay: rnd(25, 45) };
    }
    for (let k = 0; !goal && k < 12; k++) {
      const [x0, z0, x1, z1] = R.bounds, near = me && k < 4 && Math.random() < 0.2;
      const p = R.nearest(near ? me.x + rnd(-0.9, 0.9) : rnd(x0, x1), near ? me.z + rnd(-0.9, 0.9) : rnd(z0, z1));
      if (!p || !free(p[0], p[1], 0, others) || (me && Math.hypot(me.x - p[0], me.z - p[1]) < 0.45)) continue;
      goal = { x: p[0], z: p[1], y: 0, p: Math.random() < 0.55 ? 'sit' : 'loaf', a: near ? Math.atan2(me.x - p[0], me.z - p[1]) : rnd(-3, 3), gx: p[0], gz: p[1], stay: rnd(8, 16) };
    }
    if (!goal) return; // 빈 자리가 없음 → 그대로 쉼 (다음에 다시)
    goal.y = Math.round(goal.y * 100) / 100;
    setGoal(c, goal);
    o.onGoal?.(c.id, goal);
  }

  function tickOne(c, t, dt, me) {
    let pose = c.pose, moving = false, lift = 0;
    const petting = t - c.petT < 2.6;
    if (o.auth && !petting && !c.path.length && !c.hop && t > c.nextT) { pick(c, me); c.nextT = t + (c.goal?.stay || 10) + 3; }
    if (c.hop) { // 폴짝 (올라가기·내려오기)
      c.hop.t += dt;
      const k = hopAt(c.hop.t), [ax, az, ay] = c.hop.from, [bx, bz, by] = c.hop.to;
      c.x = ax + (bx - ax) * k; c.z = az + (bz - az) * k; c.y = ay + (by - ay) * k; lift = Math.sin(k * Math.PI) * 0.25;
      if (Math.hypot(bx - ax, bz - az) > 0.01) { let a = Math.atan2(bx - ax, bz - az) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 16); }
      pose = 'hop';
      if (c.hop.t >= LEN.hop) {
        const then = c.hop.then; c.hop = null; c.y = by;
        if (then === 'walk' && c.goal) c.path = routeTo(c, c.goal.gx, c.goal.gz);
        else if (then === 'rest' && c.goal) { c.pose = c.goal.p; c.yaw = c.goal.a; }
      }
    } else if (c.path.length && !petting) {
      const [tx, tz] = c.path[0], dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d < 0.03) c.path.shift();
      else { const s = Math.min(d, SPEED * dt); c.x += (dx / d) * s; c.z += (dz / d) * s; let a = Math.atan2(dx, dz) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 10); moving = true; }
      if (!c.path.length && c.goal) { // 바닥 자리에 닿음
        if (c.goal.y > 0.1) { c.hop = { from: [c.x, c.z, 0], to: [c.goal.x, c.goal.z, c.goal.y], t: 0, then: 'rest' }; c.side = [c.goal.gx, c.goal.gz]; }
        else if (Math.hypot(c.goal.x - c.x, c.goal.z - c.z) > 0.05) c.path = [[c.goal.x, c.goal.z]];
        else { c.pose = c.goal.p; c.y = c.goal.y; c.yaw = c.goal.a; }
      }
      pose = moving ? 'walk' : c.pose;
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
    if (moving || c.hop || petting || c.path.length) c.restT = t;
    else {
      const sec = t - c.restT, up = c.y > 0.1;
      if (up && sec < 5) m = 'knead'; // 침대·소파에 올라오면 꾹꾹이부터
      else if (pose === 'belly') { m = Math.floor(sec / 15) % 2 ? 'belly' : 'sleep'; zz = true; } // 쿨쿨 ↔ 뒹굴
      else m = idle(pose, c.n, sec, c.b.now, false);
    }
    const b = c.b; b.x = c.x + c.ox; b.y = 0.05 + c.y; b.z = c.z + c.oz; b.lift = lift; b.yaw = c.yaw; b.play(m, t);
    c.zz.visible = zz; if (zz) { const s = Math.sin(c.yaw), k = Math.cos(c.yaw), x = m === 'belly' ? -0.1 : 0.12; c.zz.position.set(b.x + k * x + s * 0.2, b.y + 0.5 + Math.sin(t * 1.6) * 0.025, b.z - s * x + k * 0.2); }
    if (c.heart.visible) { const k = (t - c.heartT) / 1.3; c.heart.position.set(c.x, 0.05 + c.y + 0.7 + k * 0.4, c.z); c.heart.material.opacity = 1 - k; if (k >= 1) c.heart.visible = false; }
  }
  const box = new THREE.Box3();
  return {
    set,
    tick(t, dt, me) { for (const c of cats.values()) tickOne(c, t, dt, me); herd?.update(t, o.camera); },
    setGoal(id, goal, snap) { const c = cats.get(id); if (c) setGoal(c, goal, snap); },
    // 🪑 사람이 앉거나 누운 자리(pts)에 있던·가던 고양이는 다른 데로 (할 일을 정하는 주인 화면만)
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
  return [m.c, { x: x / 100, z: z / 100, y: y / 100, gx: gx / 100, gz: gz / 100, a: a / 100, p: m.p }];
}
export const packCatGoal = (id, g) => ({ c: id, x: Math.round(g.x * 100), z: Math.round(g.z * 100), y: Math.round(g.y * 100), gx: Math.round(g.gx * 100), gz: Math.round(g.gz * 100), a: Math.round(g.a * 100), p: g.p });
