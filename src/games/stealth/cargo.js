// 📦 쉿, 낚시 금지 — 들고 다니는 것과 놓인 것의 모양 (docs/dev/stealth-fishing.md): 물고기 양동이 · 회 보자기 · 물가에서 쓰는 낚싯대
import * as THREE from 'three';
import { dropGeo, makeBobber, makeLine, makeRod, seaHeight } from '../fishing/world.js';
import { give, take } from './fishPool.js';
import { CAR, REEL } from './rules.js';
import { waterYaw } from './sight.js';

const { PI, sin, cos, hypot, atan2 } = Math, mat = (color) => new THREE.MeshLambertMaterial({ color });
const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };

const swing = new THREE.Quaternion(), eul = new THREE.Euler(), CRATE = 3; // CRATE = 이 마릿수부터 생선 상자
/* 드는 짐. fish = 낚은 물고기가 담긴 양동이(fill) · dish = 보자기에 싼 회 */
export function makeCargo(kind) {
  const g = new THREE.Group();
  if (kind !== 'dish') { // 1~2마리 = 몸 옆에 든 양동이 · CRATE마리부터 = 몸보다 넓은 생선 상자 (등 뒤에서도 보이게)
    const lit = (color) => Object.assign(mat(color), { emissive: new THREE.Color(color), emissiveIntensity: 0.22 }), pail = new THREE.Group(), crate = new THREE.Group(), tin = lit('#a3b6c7'), dark = lit('#5f7385'), water = lit('#4db4d8'); g.add(pail, crate); pail.scale.setScalar(1.25); pail.position.y = -0.03;
    put(pail, new THREE.CylinderGeometry(0.15, 0.115, 0.22, 20, 1, true), tin, 0, 0, 0).material.side = THREE.DoubleSide; put(pail, new THREE.CylinderGeometry(0.115, 0.115, 0.01, 20), dark, 0, -0.105, 0); put(pail, new THREE.TorusGeometry(0.15, 0.011, 6, 24), dark, 0, 0.11, 0, PI / 2);
    put(pail, new THREE.TorusGeometry(0.15, 0.008, 6, 20, PI), dark, 0, 0.11, 0, 0, PI / 2).scale.y = 1.3; // 손잡이
    const top = put(pail, new THREE.CircleGeometry(0.143, 20), water, 0, 0.07, 0, -PI / 2);
    const foam = lit('#e9eef2'), rim = lit('#4f86b8'), ice = lit('#cfeaf5'), W = 0.74, D = 0.36; put(crate, new THREE.BoxGeometry(W, 0.02, D), foam, 0, -0.1, 0); for (const q of [-1, 1]) { put(crate, new THREE.BoxGeometry(W, 0.2, 0.025), foam, 0, 0, (q * D) / 2); put(crate, new THREE.BoxGeometry(0.025, 0.2, D), foam, (q * W) / 2, 0, 0); put(crate, new THREE.BoxGeometry(W + 0.03, 0.035, 0.04), rim, 0, 0.1, (q * D) / 2); put(crate, new THREE.BoxGeometry(0.04, 0.035, D + 0.03), rim, (q * W) / 2, 0.1, 0); }
    put(crate, new THREE.BoxGeometry(W - 0.03, 0.02, D - 0.03), ice, 0, 0.05, 0); // 둘 다 보이는 채로 둠: 미리 준비(warm.js)에서 그려 보게. 드는 순간 fill이 하나만 남김
    const slots = [[-0.03, 0], [0.06, 0.03]]; let held = [];
    g.userData.fill = (kinds) => {
      held.forEach(give); const big = g.userData.crate = kinds.length >= CRATE; pail.visible = !big; crate.visible = big;
      held = kinds.map((k, i) => { const m = take(k); m.userData.anim?.(0.7);
        if (big) { const q = i % 2 ? 1 : -1, row = (i >> 1) - 0.8; m.scale.setScalar(0.42); m.position.set(q * 0.3, 0.13 + (i >> 1) * 0.02, row * 0.1); m.rotation.set(0, q > 0 ? PI : 0, 0); m.userData.out = q; crate.add(m); } // 꼬리가 양옆으로
        else { const [x, z] = slots[i]; m.scale.setScalar(kinds.length > 1 ? 0.3 : 0.37); m.position.set(x, 0.13, z); m.rotation.set(0, i * 1.3, -PI / 2 + (x > 0 ? -1 : 1) * 0.16); pail.add(m); } // 머리부터 들어가 꼬리가 나옴
        m.userData.r0 = m.rotation.clone(); return m; });
    };
    /* 걸으면 흔들리고 물이 찰랑, 꼬리는 가끔 파닥. q = 몸이 숙어도 짐은 똑바로 서 있게 하는 돌림 */
    g.userData.tick = (now, ph, go, q) => {
      const k = go ? 1 : 0.15, big = g.userData.crate; g.quaternion.copy(q).multiply(swing.setFromEuler(eul.set(big ? 0 : sin(ph) * 0.24 * k, 0, big ? -sin(ph) * 0.07 * k : Math.abs(sin(ph)) * 0.1 * k))); top.rotation.y = sin(ph * 2 + 0.6) * 0.16 * k;
      held.forEach((m, i) => { const flap = Math.max(0, sin(now * 1.3 + i * 2.1)) ** 6, r = m.userData.r0, w = sin(now * 26 + i) * 0.3 * flap; m.userData.anim?.(now * (1 + k) + i); m.rotation.set(r.x, r.y + (big ? w : 0), r.z + (big ? 0 : w * 0.6)); });
    };
  } else {
    const cloth = mat('#b8323a'), fold = mat('#d6525a'), rim = mat('#f3dfb4');
    put(g, new THREE.BoxGeometry(0.34, 0.13, 0.26), cloth, 0, -0.02, 0); put(g, new THREE.BoxGeometry(0.35, 0.018, 0.27), rim, 0, -0.045, 0);
    put(g, new THREE.SphereGeometry(0.04, 12, 8), fold, 0, 0.075, 0); for (const s of [-1, 1]) put(g, new THREE.ConeGeometry(0.05, 0.14, 10), fold, s * 0.075, 0.095, 0, 0, 0, s * 1.15).scale.z = 0.55; // 매듭
  }
  return g;
}

/* 📦 종이 상자를 쓰면 물고기 꼬리가 상자 뒤와 옆으로 삐져나옴 */
export function makeTails(w, d) {
  const g = new THREE.Group(), at = [[-0.1, 0], [0.16, 0], [0, 1], [0, -1], [0.03, 0]]; let held = [];
  return { group: g, fill(kinds) { held.forEach(give); held = kinds.map((k, i) => { const [x, s] = at[i], m = take(k), y = s ? (s > 0 ? PI : 0) : PI / 2; m.scale.setScalar(0.42); m.position.set(s ? s * (w / 2 - 0.05) : x, i === 4 ? 0.36 : 0.17, s ? 0.06 : d / 2 - 0.05); m.rotation.y = y; m.userData.y0 = y; g.add(m); return m; }); },
    tick(now, go) { held.forEach((m, i) => { const f = go ? 0.5 : Math.max(0, sin(now * 1.1 + i * 2.3)) ** 8; m.rotation.y = m.userData.y0 + sin(now * 22 + i) * 0.3 * f; m.userData.anim?.(now + i); }); } };
}

/* 두 손에 짐 들기 (나 = plazaStealth.js, 남 = others.js) */
export function gripCargo(c, cargo, on) {
  if (on) { const u = cargo.userData, side = u.fill && !u.crate, w = u.crate ? 0.39 : 0.19; cargo.position.set(side ? 0.42 : 0, side ? 0.43 : u.crate ? 0.66 : 0.7, side ? -0.04 : -0.38 + (u.crate ? 0 : 0.04)); (c.chest || c.body).add(cargo); if (!side) c.hands.holdIn(cargo, -w, -0.03, 0); if (side) c.hands.gripPaddleIn(cargo, 0, 0.34, 0); else c.hands.gripPaddleIn(cargo, w, -0.03, 0); return; }
  cargo.removeFromParent(); if (c.hands.holding === cargo) c.hands.release(); if (c.hands.paddleHeld === cargo) c.hands.releasePaddle();
}
/* 🚗 차에 치여 날아가서 눕고 → 일어남. d = { t 지난 초, from, to } (나·남 같은 모습) */
export function tumble(g, d) {
  const k = Math.min(1, d.t / 0.55), up = Math.max(0, Math.min(1, (d.t - CAR.down + 0.4) / 0.4)), lie = Math.min(1, d.t / 0.4) * (1 - up);
  g.position.x = d.from[0] + (d.to[0] - d.from[0]) * k; g.position.z = d.from[1] + (d.to[1] - d.from[1]) * k; g.position.y += sin(k * PI) * 1.1 + lie * 0.16; g.rotation.x = -lie * 1.45 - (k < 1 ? sin(k * PI) * 0.8 : 0);
}
export { waterYaw };
/* 다음에 물 물고기의 그림자 (물 위에서 어른거림). big = 큰 놈 */
export function makeShade() {
  const m = new THREE.MeshBasicMaterial({ color: '#06202e', transparent: true, opacity: 0.62, depthWrite: false, depthTest: true, side: THREE.DoubleSide }), s = new THREE.Shape(); s.ellipse(0, 0, 0.42, 0.15, 0, PI * 2); const t = new THREE.Shape(); t.moveTo(-0.34, 0); t.lineTo(-0.68, 0.19); t.lineTo(-0.58, 0); t.lineTo(-0.68, -0.19);
  const g = new THREE.Group(); g.visible = false; for (const q of [s, t]) put(g, new THREE.ShapeGeometry(q, 20), m, 0, 0, 0, -PI / 2).renderOrder = 3; let k = 0;
  return { group: g, tick(now, dt, on, big, at, yaw, pull) { k += ((on ? 1 : 0) - k) * Math.min(1, dt * 3); g.visible = k > 0.03; if (!g.visible) return; const a = now * (pull ? 2.6 : 0.7), R = pull ? 0.9 : 1.6, x = at[0] - sin(yaw) * 8.5 + cos(a) * R, z = at[1] - cos(yaw) * 8.5 + sin(a) * R; m.color.set(big === 2 ? '#ffb52e' : '#06202e'); g.position.set(x, seaHeight(x, z, now) + 0.16, z); g.rotation.y = -a - PI / 2; g.scale.setScalar((big ? 2.8 : 1.3) * k); } };
}

/* 🎣 물가에서만 드는 낚싯대. tick: 감은 만큼(0~1) 찌가 다가오고 대가 휨 */
export function makeTackle(c, root) {
  const rod = makeRod(c.gear?.rod), bob = makeBobber(c.gear?.bob), L = makeLine(), tip = new THREE.Vector3(), to = new THREE.Vector3(); let on = false, yaw = 0, spin = 0;
  return {
    get on() { return on; }, get yaw() { return yaw; },
    show(v, at) {
      if (v === on) return; on = v;
      if (!v) { rod.ungrip(c.hands); rod.root.removeFromParent(); bob.removeFromParent(); L.line.removeFromParent(); return; }
      yaw = waterYaw(at);
      rod.place(0); c.group.add(rod.root); rod.grip(c.hands); root.add(bob, L.line);
    },
    tick(now, k, pull, at) {
      if (!on) return; const far = REEL.cast * (1 - k * 0.55), x = at[0] - sin(yaw) * (far + 1.2) + sin(now * 2.3) * 0.18 * (1 + pull), z = at[1] - cos(yaw) * (far + 1.2) + cos(now * 1.9) * 0.18;
      if (pull) { spin += 0.28; rod.reelHandle.rotation.x = spin; } rod.pose(-1.0 + pull * 0.22, 0.12 + pull * 0.7, sin(now * 3) * 0.3 * pull, pull * sin(now * 40)); rod.tick(now, 1 / 60, {});
      bob.position.set(x, seaHeight(x, z, now) - pull * 0.12, z); bob.rotation.set(sin(now * 9) * 0.25 * pull, 0, cos(now * 7) * 0.2 * pull); c.group.updateMatrixWorld(true); root.worldToLocal(rod.tip.getWorldPosition(tip)); to.copy(bob.position); to.y += 0.5; L.set(tip, to, pull ? 0.05 : 0.5, pull * 0.012, now);
    },
    free() { this.show(false); for (const g of [rod.root, bob, L.line]) dropGeo(g); },
  };
}
export const lookAt = (a, b) => atan2(-(b[0] - a[0]), -(b[1] - a[1]));
export const far = (a, b) => hypot(a[0] - b[0], a[1] - b[1]);
/* 🟢 와사비 한 덩이 (던지는 것) */
export function makeWasabi() { const g = new THREE.Group(), m = mat('#9cc65a'); for (const [x, y, z, r] of [[0, 0, 0, 0.09], [0.06, 0.03, 0.02, 0.06], [-0.05, 0.04, -0.03, 0.06], [0, 0.09, 0, 0.045]]) put(g, new THREE.SphereGeometry(r, 12, 9), m, x, y, z); return g; }
