// 📦 쉿, 낚시 금지 — 들고 다니는 것과 놓인 것의 모양 (docs/dev/stealth-fishing.md): 물고기 양동이 · 회 보자기 · 물가에서 쓰는 낚싯대
import * as THREE from 'three';
import { shoreAt } from '../island/ground.js';
import { dropGeo, makeBobber, makeLine, makeRod, seaHeight } from '../fishing/world.js';
import { REEL } from './rules.js';

const { PI, sin, cos, hypot, atan2 } = Math, mat = (color) => new THREE.MeshLambertMaterial({ color });
const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };

/* 두 손으로 드는 짐. fish·sunja(금빛) = 꼬리가 나온 양동이 · dish = 보자기에 싼 회 */
export function makeCargo(kind) {
  const g = new THREE.Group();
  if (kind !== 'dish') {
    const tin = mat('#8fa3b5'), dark = mat('#5f7385'), gold = kind === 'sunja', fish = mat(gold ? '#ffc42e' : '#ff9a4a'), fin = mat(gold ? '#fff0b0' : '#ffc46b'); if (gold) fish.emissive.set('#7a4a00');
    put(g, new THREE.CylinderGeometry(0.15, 0.115, 0.22, 20, 1, true), tin, 0, 0, 0).material.side = THREE.DoubleSide; put(g, new THREE.CylinderGeometry(0.115, 0.115, 0.01, 20), dark, 0, -0.105, 0); put(g, new THREE.TorusGeometry(0.15, 0.011, 6, 24), dark, 0, 0.11, 0, PI / 2);
    put(g, new THREE.CircleGeometry(0.143, 20), new THREE.MeshLambertMaterial({ color: '#4db4d8' }), 0, 0.07, 0, -PI / 2);
    g.userData.tails = [[0.02, 0], [-0.07, 0.04], [0.085, 0.03], [-0.03, -0.075], [0.05, 0.08]].map(([x, z], i) => { const tail = new THREE.Group(); tail.position.set(x, 0.07, z); tail.rotation.set(0, i * 1.3, (x > 0 ? -1 : 1) * 0.16); tail.visible = i === 0; g.add(tail);
    put(tail, new THREE.SphereGeometry(0.06, 14, 10), fish, 0, 0.06, 0).scale.set(0.75, 1.8, 0.6); for (const s of [-1, 1]) put(tail, new THREE.SphereGeometry(0.055, 12, 8), fin, s * 0.045, 0.2, 0, 0, 0, -s * 0.6).scale.set(0.55, 1.25, 0.28); return tail; });
  } else {
    const cloth = mat('#b8323a'), fold = mat('#d6525a'), rim = mat('#f3dfb4');
    put(g, new THREE.BoxGeometry(0.34, 0.13, 0.26), cloth, 0, -0.02, 0); put(g, new THREE.BoxGeometry(0.35, 0.018, 0.27), rim, 0, -0.045, 0);
    put(g, new THREE.SphereGeometry(0.04, 12, 8), fold, 0, 0.075, 0); for (const s of [-1, 1]) put(g, new THREE.ConeGeometry(0.05, 0.14, 10), fold, s * 0.075, 0.095, 0, 0, 0, s * 1.15).scale.z = 0.55; // 매듭
  }
  return g;
}

export const waterYaw = (at) => { let best = 9, yaw = 0; for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * PI, d = shoreAt(at[0] - sin(a) * 3, at[1] - cos(a) * 3).d; if (d < best) { best = d; yaw = a; } } return yaw; }; // 물이 가장 가까운 쪽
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
