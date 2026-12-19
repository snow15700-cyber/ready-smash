// 🐱 우리 집 고양이 (docs/dev/home.md 6-6) — ♥6 고양이 한 마리가 내 집 안에 삶
//  · 돌아다니기(앉기·식빵) · 침대·소파·러그 위에 올라가 자기 · 쓰다듬기(손님도) — 12/19 사용자
//  · 주인 화면이 정함(auth): 다음 할 일(goal)을 고르면 onGoal(goal) → 집 채널 'cat'으로 손님에게. 손님 화면은 받은 goal로 같은 길을 걸음
//  · goal = { x, z, y(올라간 높이 · 바닥 0), p: 'sit'|'loaf'|'belly', a(바라볼 방향), gx, gz(올라가기 전 바닥 자리) }
import * as THREE from 'three';
import { makeCat, setCatWear } from '../cats/models.js';

const SCALE = 0.75, SPEED = 0.85, HOP = 0.45;
// 올라가 자는 가구 → 윗면 높이 (m)
export const NAP_TOP = { bed: 0.56, sofa: 0.46, rug: 0.03, furRug: 0.07 };
export const CAT_POSES = ['sit', 'loaf', 'belly'];
const rnd = (a, b) => a + Math.random() * (b - a);

// o = { scene, id, wear, rules() → 걷기 규칙, items() → 놓인 가구, auth(주인 화면), onGoal(goal), start: [x, z] }
export function createHomeCat(o) {
  const m = makeCat(o.id), g = new THREE.Group();
  m.scale.setScalar(SCALE); g.add(m); o.scene.add(g);
  setCatWear(m, o.wear || {});
  const c = { x: o.start[0], z: o.start[1], y: 0, yaw: Math.random() * 6, path: [], pose: 'sit', goal: null, hop: null, side: null, petT: -9, nextT: 0, got: false };
  // 하트 💗 (쓰다듬기)
  const cv = document.createElement('canvas'); cv.width = cv.height = 96;
  const cx = cv.getContext('2d'); cx.font = '72px sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('💗', 48, 52);
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), depthWrite: false, transparent: true }));
  heart.scale.set(0.28, 0.28, 1); heart.visible = false; o.scene.add(heart);
  let heartT = -9;

  // 바닥 길 (지금 바닥 자리 → 목표 바닥 자리)
  function routeTo(gx, gz) {
    const R = o.rules(), to = R.nearest(gx, gz), from = R.nearest(c.x, c.z);
    if (!to || !from) return [];
    return R.route(from, to) || [to];
  }
  // 새 할 일 (주인 화면이 고르거나, 손님 화면이 받음) · snap = 처음 받은 것 → 그 자리에 바로
  function setGoal(goal, snap = false) {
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
    c.path = routeTo(goal.gx, goal.gz);
  }
  // 주인 화면: 다음에 할 일 고르기 — 35% 가구 위에서 자기(있으면) · 나머지 집 안 아무 곳(앉기·식빵)
  function pick(me) {
    const R = o.rules(), naps = o.items().filter((it) => NAP_TOP[it.f] != null);
    let goal = null;
    if (naps.length && Math.random() < 0.35) {
      const it = naps[Math.floor(Math.random() * naps.length)], top = NAP_TOP[it.f], p = Math.random() < 0.6 ? 'belly' : 'loaf';
      if (top < 0.1) { // 러그 = 걸을 수 있는 바닥 → 그 위 아무 곳
        const q = R.nearest(it.x + rnd(-0.3, 0.3), it.z + rnd(-0.3, 0.3));
        if (q) goal = { x: q[0], z: q[1], y: top, p, a: rnd(-3, 3), gx: q[0], gz: q[1], stay: rnd(25, 45) };
      } else { // 침대·소파 = 옆 바닥까지 걸어가서 폴짝
        const side = R.nearest(it.x, it.z);
        if (side) goal = { x: it.x + rnd(-0.15, 0.15), z: it.z + rnd(-0.15, 0.15), y: top, p, a: rnd(-3, 3), gx: side[0], gz: side[1], stay: rnd(25, 45) };
      }
    }
    if (!goal) {
      const [x0, z0, x1, z1] = R.bounds;
      // 20%는 주인 가까이 와서 앉음
      const near = me && Math.random() < 0.2;
      const p = R.nearest(near ? me.x + rnd(-0.8, 0.8) : rnd(x0, x1), near ? me.z + rnd(-0.8, 0.8) : rnd(z0, z1));
      if (!p) return;
      goal = { x: p[0], z: p[1], y: 0, p: Math.random() < 0.55 ? 'sit' : 'loaf', a: near ? Math.atan2(me.x - p[0], me.z - p[1]) : rnd(-3, 3), gx: p[0], gz: p[1], stay: rnd(8, 16) };
    }
    goal.y = Math.round(goal.y * 100) / 100;
    setGoal(goal);
    o.onGoal?.(goal);
  }
  const busy = () => c.path.length || c.hop;

  function tick(t, dt, me) {
    let pose = c.pose, moving = false;
    const petting = t - c.petT < 2.6;
    if (o.auth && !petting && !busy() && t > c.nextT) { pick(me); c.nextT = t + (c.goal?.stay || 10) + 3; }
    if (c.hop) { // 폴짝 (올라가기·내려오기)
      c.hop.t += dt / HOP;
      const k = Math.min(1, c.hop.t), [ax, az, ay] = c.hop.from, [bx, bz, by] = c.hop.to;
      c.x = ax + (bx - ax) * k; c.z = az + (bz - az) * k; c.y = ay + (by - ay) * k + Math.sin(k * Math.PI) * 0.25;
      c.yaw = Math.atan2(bx - ax, bz - az) || c.yaw;
      pose = 'stand';
      if (k >= 1) {
        const then = c.hop.then; c.hop = null; c.y = by;
        if (then === 'walk' && c.goal) c.path = routeTo(c.goal.gx, c.goal.gz);
        else if (then === 'rest' && c.goal) { c.pose = c.goal.p; c.yaw = c.goal.a; }
      }
    } else if (c.path.length && !petting) {
      const [tx, tz] = c.path[0], dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d < 0.03) c.path.shift();
      else { const s = Math.min(d, SPEED * dt); c.x += (dx / d) * s; c.z += (dz / d) * s; let a = Math.atan2(dx, dz) - c.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); c.yaw += a * Math.min(1, dt * 10); moving = true; }
      if (!c.path.length && c.goal) { // 바닥 자리에 닿음
        if (c.goal.y > 0.1) { c.hop = { from: [c.x, c.z, 0], to: [c.goal.x, c.goal.z, c.goal.y], t: 0, then: 'rest' }; c.side = [c.goal.gx, c.goal.gz]; }
        else if (Math.hypot(c.goal.x - c.x, c.goal.z - c.z) > 0.05) c.path = [[c.goal.x, c.goal.z]]; // 러그 위 (걸을 수 있는 바닥)
        else { c.pose = c.goal.p; c.y = c.goal.y; c.yaw = c.goal.a; }
      }
      pose = moving ? 'walk' : c.pose;
    }
    if (petting) pose = 'pet';
    g.position.set(c.x, 0.05 + c.y, c.z); g.rotation.y = c.yaw;
    m.userData.anim(t, pose);
    if (heart.visible) { const k = (t - heartT) / 1.3; heart.position.set(c.x, 0.05 + c.y + 0.7 + k * 0.4, c.z); heart.material.opacity = 1 - k; if (k >= 1) heart.visible = false; }
  }
  // 쓰다듬기 연출 (누가 쓰다듬든 — 고양이는 2.6초 그 자리에서 머리를 비빔, 그동안 걷기 멈춤)
  function pet(t, faceX, faceZ) {
    c.petT = t;
    if (faceX != null && c.y < 0.1) c.yaw = Math.atan2(faceX - c.x, faceZ - c.z);
    heartT = t + 0.6; setTimeout(() => { heart.visible = true; }, 600);
  }
  const box = new THREE.Box3();
  return {
    tick, setGoal, pet,
    get goal() { return c.goal; },
    pos: () => ({ x: c.x, z: c.z, y: c.y }),
    setWear: (w) => setCatWear(m, w || {}),
    // 누른 곳이 고양이인가 (몸보다 조금 넉넉하게)
    hit(ray) { box.setFromObject(g).expandByScalar(0.12); return ray.ray.intersectsBox(box); },
    dispose() {
      o.scene.remove(g); o.scene.remove(heart);
      g.traverse((q) => { q.geometry?.dispose?.(); });
      heart.material.map.dispose(); heart.material.dispose();
    },
  };
}
// 받은 'cat' 검사 → goal | null (cm 정수 · 자세 3가지)
export function cleanCatGoal(m) {
  const I = (v, a, b) => (Number.isInteger(v) && v >= a && v <= b ? v : null);
  const x = I(m?.x, -3000, 3000), z = I(m?.z, -3000, 3000), y = I(m?.y, 0, 120), gx = I(m?.gx, -3000, 3000), gz = I(m?.gz, -3000, 3000), a = I(m?.a, -400, 400);
  if (x == null || z == null || y == null || gx == null || gz == null || a == null || !CAT_POSES.includes(m.p)) return null;
  return { x: x / 100, z: z / 100, y: y / 100, gx: gx / 100, gz: gz / 100, a: a / 100, p: m.p };
}
export const packCatGoal = (g) => ({ x: Math.round(g.x * 100), z: Math.round(g.z * 100), y: Math.round(g.y * 100), gx: Math.round(g.gx * 100), gz: Math.round(g.gz * 100), a: Math.round(g.a * 100), p: g.p });
