// 📦 쉿, 낚시 금지 — 들고 다니는 것과 놓인 것의 모양 (docs/dev/stealth-fishing.md): 물고기 양동이 · 회 보자기 · 짐더미(숨을 곳) · 물가에서 쓰는 낚싯대
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { shoreAt } from '../island/ground.js';
import { dropGeo, makeBobber, makeLine, makeRod, seaHeight } from '../fishing/world.js';
import { COVERS, REEL } from './rules.js';

const { PI, sin, cos, hypot, atan2 } = Math, mat = (color) => new THREE.MeshLambertMaterial({ color });
const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };

/* 두 손으로 드는 짐. fish = 꼬리가 나온 양동이 · dish = 보자기에 싼 회 */
export function makeCargo(kind) {
  const g = new THREE.Group();
  if (kind === 'fish') {
    const tin = mat('#8fa3b5'), dark = mat('#5f7385'), fish = mat('#ff9a4a'), fin = mat('#ffc46b');
    put(g, new THREE.CylinderGeometry(0.15, 0.115, 0.22, 20, 1, true), tin, 0, 0, 0).material.side = THREE.DoubleSide; put(g, new THREE.CylinderGeometry(0.115, 0.115, 0.01, 20), dark, 0, -0.105, 0); put(g, new THREE.TorusGeometry(0.15, 0.011, 6, 24), dark, 0, 0.11, 0, PI / 2);
    put(g, new THREE.CircleGeometry(0.143, 20), new THREE.MeshLambertMaterial({ color: '#4db4d8' }), 0, 0.07, 0, -PI / 2);
    const tail = new THREE.Group(); tail.position.set(0.02, 0.07, 0); g.add(tail); g.userData.tail = tail;
    put(tail, new THREE.SphereGeometry(0.06, 14, 10), fish, 0, 0.06, 0).scale.set(0.75, 1.8, 0.6); for (const s of [-1, 1]) put(tail, new THREE.SphereGeometry(0.055, 12, 8), fin, s * 0.045, 0.2, 0, 0, 0, -s * 0.6).scale.set(0.55, 1.25, 0.28);
  } else {
    const cloth = mat('#b8323a'), fold = mat('#d6525a'), rim = mat('#f3dfb4');
    put(g, new THREE.BoxGeometry(0.34, 0.13, 0.26), cloth, 0, -0.02, 0); put(g, new THREE.BoxGeometry(0.35, 0.018, 0.27), rim, 0, -0.045, 0);
    put(g, new THREE.SphereGeometry(0.04, 12, 8), fold, 0, 0.075, 0); for (const s of [-1, 1]) put(g, new THREE.ConeGeometry(0.05, 0.14, 10), fold, s * 0.075, 0.095, 0, 0, 0, s * 1.15).scale.z = 0.55; // 매듭
  }
  return g;
}

/* 📦 짐더미 (높이 약 1.25m, 반지름 0.75m). 모양 0 = 나무통 · 1 = 궤짝 */
export const PILE = { r: 0.75, h: 1.35 };
export const coverSolids = COVERS.map(([, x, z]) => ({ x, z, ...PILE }));
export function makePiles() {
  const root = new THREE.Group(), wood = mat('#a8713f'), wood2 = mat('#8f5c33'), band = mat('#4b4f58'), crate = mat('#c2935a'), slat = mat('#9c703f'), net = mat('#4f7f78'), snow = mat('#f4f7fb');
  const barrel = (g, x, z, y = 0, s = 1) => { const b = new THREE.Group(); b.position.set(x, y, z); b.scale.setScalar(s); g.add(b); const P = [[0.27, 0], [0.325, 0.2], [0.34, 0.42], [0.325, 0.64], [0.27, 0.84]].map(([r, h]) => new THREE.Vector2(r, h)); put(b, new THREE.LatheGeometry(P, 18), wood, 0, 0, 0); put(b, new THREE.CylinderGeometry(0.265, 0.265, 0.02, 18), wood2, 0, 0.83, 0); for (const [h, r] of [[0.15, 0.322], [0.69, 0.322]]) put(b, new THREE.CylinderGeometry(r, r, 0.05, 18, 1, true), band, 0, h, 0); return b; };
  const box = (g, x, z, y, w, h, d, ry = 0) => { const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.y = ry; g.add(b); put(b, new THREE.BoxGeometry(w, h, d), crate, 0, h / 2, 0); for (const s of [-1, 1]) { for (const u of [0.08, h - 0.08]) put(b, new THREE.BoxGeometry(w + 0.03, 0.09, 0.03), slat, 0, u, (s * (d + 0.01)) / 2); for (const u of [-1, 1]) put(b, new THREE.BoxGeometry(0.09, h, 0.035), slat, u * (w / 2 - 0.045), h / 2, (s * (d + 0.015)) / 2); } return b; };
  for (const [name, x, z, kind, yaw] of COVERS) {
    const g = new THREE.Group(); g.name = name; g.position.set(x, PLAZA.heightAt(x, z) - 0.02, z); g.rotation.y = yaw; root.add(g);
    if (kind === 0) { barrel(g, -0.36, 0.12); barrel(g, 0.34, 0.2); barrel(g, 0, -0.38); barrel(g, 0, 0.02, 0.84, 0.66); put(g, new THREE.TorusGeometry(0.2, 0.05, 8, 20), net, 0.34, 0.88, 0.2, PI / 2); }
    else { box(g, -0.3, 0, 0, 0.66, 0.66, 0.8, 0.06); box(g, 0.38, -0.08, 0, 0.62, 0.56, 0.72, -0.1); box(g, -0.08, -0.02, 0.66, 0.72, 0.56, 0.6, 0.28); put(g, new THREE.BoxGeometry(0.56, 0.05, 0.44), snow, -0.08, 1.235, -0.02, 0, 0.28); }
  }
  return root;
}

/* 🎣 물가에서만 드는 낚싯대. tick: 감은 만큼(0~1) 찌가 다가오고 대가 휨 */
export function makeTackle(c, root) {
  const rod = makeRod(c.gear?.rod), bob = makeBobber(c.gear?.bob), L = makeLine(), tip = new THREE.Vector3(), to = new THREE.Vector3(); let on = false, yaw = 0, spin = 0;
  return {
    get on() { return on; }, get yaw() { return yaw; },
    show(v, at) {
      if (v === on) return; on = v;
      if (!v) { rod.ungrip(c.hands); rod.root.removeFromParent(); bob.removeFromParent(); L.line.removeFromParent(); return; }
      let best = 9; for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, d = shoreAt(at[0] - sin(a) * 3, at[1] - cos(a) * 3).d; if (d < best) { best = d; yaw = a; } } // 물이 가장 가까운 쪽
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
