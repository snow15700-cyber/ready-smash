// 🎣 낚싯대 10개 (docs/dev/fishing/items.md 3장) — 목표 그림 docs/dev/ref/fish/1~3
// 곧게 세운 모양으로 짬: y 0 = 왼손, 0.32 = 릴, 2.5 = 끝(줄이 나오는 곳 — 모두 같음). 손잡이 아래(y < 0)는 butt만큼. +z = 릴·앞면
// 돌려줌 = 기본 낚싯대(world.js makeRod)와 같은 것 + hit(맞춤) · caught(잡음) · tick(매 프레임)
import * as THREE from 'three';
import { SPR, at, ball, box, buildRod, disc, glowSprite, helix, lathe, mix, motes, taper, torus, tube, waterMat } from './gearKit.js';
import { makeWhale, ribbonGeo } from './pingWhale.js';

export const ROD_LIST = [
  ['rod_scallion', '대파', 'rare'], ['rod_selfie', '셀카봉', 'rare'], ['rod_broom', '마당 빗자루', 'rare'], ['rod_skewer', '탁구채 꼬치', 'rare'], ['rod_bamboo', '대나무', 'rare'],
  ['rod_guitar', '일렉기타', 'legend'], ['rod_eq', '이퀄라이저', 'legend'], ['rod_galaxy', '은하수', 'legend'], ['rod_coral', '용왕의 산호', 'legend'],
  ['rod_whale', '핑퐁 고래', 'myth'],
].map(([id, name, grade]) => ({ id, name, grade }));

const B = 0.28; // 손잡이 아래로 나온 길이
const STEEL = 0xbcc3ce, DARK = 0x2b2e36, GOLD = 0xf2b63c;
const M = { metal: 0.08, rough: 0.3 };
const rnd = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

// 릴: 원통 + 빛나는 실 + 도는 손잡이. r = 그 높이의 대 굵기
function reel(k, r, { side = STEEL, spool = 0xd8c39a, knob = DARK, band = STEEL, glow = 0, size = 1 } = {}) {
  const y = 0.32, z = r + 0.075 * size, S = size;
  for (const d of [-0.035, 0.035]) k.add(at(disc(r + 0.008, 0.018, 12), 0, y + d, 0), band, M);
  k.add(at(box(0.03, 0.07, 0.05), 0, y, r + 0.012), band, M);
  k.add(at(disc(0.045 * S, 0.075, 14), 0, y, z, 0, 0, Math.PI / 2), spool, { glow, ch: 0, smooth: 1 });
  for (const s of [-1, 1]) {
    k.add(at(disc(0.066 * S, 0.014, 18), s * 0.04, y, z, 0, 0, Math.PI / 2), side, M);
    k.add(at(disc(0.03 * S, 0.012, 12), s * 0.049, y, z, 0, 0, Math.PI / 2), mix(side, 0xffffff, 0.35), M);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; k.add(at(disc(0.008 * S, 0.004, 6), s * 0.049, y + Math.cos(a) * 0.049 * S, z + Math.sin(a) * 0.049 * S, 0, 0, Math.PI / 2), mix(side, 0x000000, 0.55)); }
  }
  const h = k.bone(0.055, y, z); k.handle = h; const bone = h.userData.id;
  k.add(at(box(0.012, 0.11, 0.022), 0.062, y + 0.045, z), side, { ...M, bone });
  k.add(at(disc(0.016, 0.05, 8), 0.092, y + 0.1, z, 0, 0, Math.PI / 2), knob, { bone });
}
// 줄 고리 + 대를 따라가는 빛나는 줄 (전설)
function guides(k, rAt, { color = STEEL, line = 0xffffff, glow = 0.8, ys = [1.0, 1.55, 2.05, 2.48], fromR = 0.05 } = {}) {
  const P = [[0, 0.39, fromR + 0.1]];
  for (const y of ys) { const r = rAt(y), z = r + 0.028; k.add(at(new THREE.TorusGeometry(0.014, 0.004, 5, 10).rotateX(Math.PI / 2), 0, y, z), color, { ...M, y }); k.add(tube([[0, y - 0.03, r * 0.8], [0, y - 0.01, z - 0.012]], 0.005, { sides: 4 }), color, { ...M, y }); k.add(at(disc(r + 0.004, 0.022, 10), 0, y - 0.03, 0), color, { ...M, y }); P.push([0, y, z]); }
  const pts = []; for (let i = 0; i < P.length - 1; i++) for (let j = 0; j < 6; j++) { const q = j / 6; pts.push(P[i].map((a, d) => a + (P[i + 1][d] - a) * q)); } pts.push(P.at(-1));
  k.add(tube(pts, 0.0035, { sides: 4 }), line, { glow });
}
const tipRing = (k, color = STEEL) => { k.add(at(disc(0.012, 0.03, 8), 0, 2.44, 0), color, { ...M, y: 2.46 }); k.add(tube([[0, 2.45, 0.008], [0, 2.485, 0.03], [0, 2.5, 0.012]], 0.004, { sides: 4 }), color, { ...M, y: 2.47 }); };
const spring = (o, dt, want, k = 90, d = 7) => { o.v += ((want - o.a) * k - o.v * d) * dt; o.a += o.v * dt; return o.a; };

const BUILD = {
  // 🥬 대파: 당기면 잎이 휘청
  rod_scallion(k) {
    k.butt = B;
    const g = (y) => mix(mix(0xf2f0de, 0xa8d26a, (y - 0.25) / 0.6), 0x7cba4a, (y - 1) / 0.6), R = rnd(7);
    k.add(lathe([[0.012, -B + 0.03], [0.075, -B + 0.045], [0.115, -0.17], [0.112, -0.1], [0.07, -0.01], [0.05, 0.08], [0.045, 0.2]], 11), (x, y) => mix(0xf6f3e6, 0xe2e2c4, (Math.sin(x * 60) + 1) / 2));
    for (let i = 0; i < 11; i++) { const a = i * 0.57 * 2, q = 0.02 + R() * 0.045; k.add(tube([[Math.cos(a) * q, -B + 0.045, Math.sin(a) * q], [Math.cos(a) * q * 1.5, -B + 0.005, Math.sin(a) * q * 1.5], [Math.cos(a) * q * 2.1, -B - 0.03, Math.sin(a) * q * 2.1]], [0.007, 0.006, 0.002], { sides: 4 }), 0xe8d6a8, { y: 0 }); }
    k.add(taper(0.19, 1.0, 0.045, 0.044, 10, 10), (x, y) => g(y)); k.add(taper(1.0, 2.5, 0.03, 0.007, 8, 18), (x, y) => mix(0x5f9e3e, 0xd3e79a, (y - 1) / 0.75));
    const L = [[0.1, 0.95, 0.044, 0], [Math.PI * 0.92, 0.85, 0.042, 0], [-0.35, 0.95, 0.05, 1], [Math.PI + 0.3, 0.86, 0.05, 1], [-Math.PI * 0.5, 0.8, 0.042, 0]].map(([a, len, w, droop], i) => {
      const y0 = 0.86 + (i % 3) * 0.05, b = k.bone(0, y0, 0), dx = Math.cos(a), dz = Math.sin(a), pts = [], rad = [];
      for (let j = 0; j <= 9; j++) { const q = j / 9, out = 0.03 + (droop ? 0.36 * q ** 1.15 : 0.2 * q ** 1.5), up = droop ? len * (0.95 * q - 1.0 * Math.max(0, q - 0.42) ** 1.35 * 1.9) : len * q; pts.push([dx * out, y0 + up, dz * out]); rad.push(w * (q < 0.12 ? 0.75 + q * 2 : 1) * (1 - q ** 3.5 * 0.94)); }
      k.add(tube(pts, rad, { sides: 4, flat: 0.22, ref: [-dz, 0, dx] }), (x, y, z) => mix(0x9dcb5c, i % 2 ? 0x2c8a45 : 0x237a3d, (Math.hypot(x, z) - 0.02) / 0.09), { bone: b.userData.id, rough: 0.5 });
      return { b, ax: new THREE.Vector3(dz, 0, -dx), a: 0, v: 0, ph: i * 1.3, k: droop ? 1.2 : 0.8 };
    });
    reel(k, 0.045); tipRing(k);
    let bend = 0;
    return { pose: (x) => { bend = x; }, hit: (p) => { for (const l of L) l.v += p ? 6 : 4; }, tick: (t, dt) => { for (const l of L) l.b.quaternion.setFromAxisAngle(l.ax, spring(l, dt, bend * 0.3 * l.k + Math.sin(t * 1.7 + l.ph) * 0.035, 70, 4)); } };
  },
  // 🤳 셀카봉: 잡는 순간 '찰칵'
  rod_selfie(k) {
    k.butt = B;
    k.add(taper(-B, 0.24, 0.034, 0.034, 12, 1, true), 0x25272d);
    for (let i = 0; i < 6; i++) { k.add(at(disc(0.043, 0.055, 12), 0, -B + 0.05 + i * 0.075, 0), 0x30333a); }
    k.add(at(disc(0.04, 0.06, 12), 0, 0.23, 0), 0x3a3e47);
    [[0.25, 0.8, 0.034], [0.8, 1.3, 0.028], [1.3, 1.8, 0.023], [1.8, 2.33, 0.018]].forEach(([a, b, r], i) => { k.add(taper(a, b, r, r, 12, 5), 0xc9ccd6, { metal: 0.08, rough: 0.28 }); if (i) { k.add(at(box(r * 2 + 0.03, 0.05, r * 2 + 0.022), 0, a, 0), [0, 0xd6a3b4, 0x9fb6d8, 0xc7b4dc][i], { y: a }); k.add(at(box(0.024, 0.028, 0.014), 0.008, a, r + 0.017), [0, 0x7fd3c7, 0xffd36b, 0xff9fb0][i], { y: a }); } });
    const y = 2.4, o = { y };
    k.add(at(box(0.045, 0.07, 0.045), 0, 2.315, 0), DARK, { y }); k.add(at(ball(0.026), 0, 2.36, 0), 0x3a3e47, o);
    k.add(at(box(0.25, 0.14, 0.022), 0, 2.45, 0), 0x3b3f48, o); k.add(at(box(0.262, 0.128, 0.016), 0, 2.45, 0), 0x565b66, o);
    k.add(at(box(0.196, 0.116, 0.004), 0, 2.45, 0.012), 0xdff3ff, { ...o, glow: 0.45 }); k.add(at(box(0.196, 0.116, 0.004), 0, 2.45, 0.0125), 0xffffff, { ...o, glow: 1.4, ch: 2 });
    k.add(at(disc(0.018, 0.012, 12), 0.085, 2.485, -0.014, Math.PI / 2), 0x1a1c22, o); k.add(at(disc(0.009, 0.014, 10), 0.085, 2.485, -0.016, Math.PI / 2), 0x5b8dff, { ...o, glow: 0.5 }); k.add(at(disc(0.008, 0.012, 8), 0.05, 2.49, -0.014, Math.PI / 2), 0xfff2c0, { ...o, glow: 1.5, ch: 2 });
    for (const s of [-1, 1]) k.add(at(box(0.05, 0.022, 0.034), 0, 2.45 + s * 0.076, 0), DARK, o);
    reel(k, 0.036);
    const fl = k.put(Object.assign(glowSprite(0xffffff, 0.9), {}), 2.45); fl.position.y += 2.45; fl.material.opacity = 0;
    let f = 0;
    return { caught: () => { f = 1.6; }, hit: (p) => { f = Math.max(f, p ? 0.55 : 0.2); }, tick: (t, dt) => { f = Math.max(0, f - dt * 3.2); k.ch[2] = f; fl.material.opacity = Math.min(1, f) * 0.9; fl.scale.setScalar(0.4 + f * 1.1); } };
  },
  // 🧹 마당 빗자루: 당기면 솔이 부스스
  rod_broom(k) {
    k.butt = B;
    const R = rnd(11), pts = [], rad = [], n = 22;
    for (let i = 0; i <= n; i++) { const q = i / n, y = 0.12 + (2.5 - 0.12) * q, e = Math.min(1, (1 - q) * 4) * Math.min(1, q * 5); pts.push([Math.sin(q * 8.5) * 0.026 * e, y, Math.sin(q * 6 + 1) * 0.016 * e]); rad.push(0.036 * (1 - q) + 0.007 + (R() - 0.5) * 0.004 * e); }
    k.add(tube(pts, rad, { sides: 7 }), (x, y, z) => mix(0x7a5133, 0x9a6b45, (Math.sin(y * 47 + x * 90) + 1) / 2));
    for (const [y, s] of [[0.85, 1], [1.2, -1], [1.5, 1], [1.95, -1]]) k.add(tube([[0, y, 0], [s * 0.045, y + 0.025, 0.01], [s * 0.066, y + 0.05, 0.014]], [0.02, 0.015, 0.012], { sides: 6 }), (x) => (Math.abs(x) > 0.058 ? mix(0xd3a878, 0xd3a878, 0) : mix(0x84583a, 0x84583a, 0)), { y });
    const tuft = [0, 1, 2, 3, 4].map((i) => ({ b: k.bone(0, 0.13, 0), a: 0, v: 0, ph: i * 2.1, dir: (i / 5) * Math.PI * 2 }));
    for (let i = 0; i < 64; i++) { // 아래 솔
      const a = i * 2.399, q = Math.sqrt((i + 0.5) / 64), T = tuft[Math.floor((((a % 6.283) + 6.283) % 6.283) / 1.2567)], out = 0.045 + q * 0.085, len = -B + 0.0 + R() * 0.045;
      k.add(tube([[Math.cos(a) * 0.04 * q, 0.17, Math.sin(a) * 0.04 * q], [Math.cos(a) * 0.055 * q, 0.1, Math.sin(a) * 0.055 * q], [Math.cos(a) * out * 0.85, -0.08, Math.sin(a) * out * 0.85], [Math.cos(a) * out, len, Math.sin(a) * out]], [0.012, 0.013, 0.014, 0.009], { sides: 4, flat: 0.6 }), [0xe3bd62, 0xd1a548, 0xc4953c, 0xeecb78][i % 4], { bone: T.b.userData.id });
    }
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; k.add(tube([[Math.cos(a) * 0.045, 0.13, Math.sin(a) * 0.045], [Math.cos(a) * 0.05, 0.2, Math.sin(a) * 0.05], [Math.cos(a) * (0.055 + R() * 0.02), 0.265 + R() * 0.03, Math.sin(a) * 0.065]], [0.014, 0.013, 0.01], { sides: 4, flat: 0.6 }), [0xe3bd62, 0xd1a548, 0xeecb78][i % 3], { y: 0 }); }
    for (const y of [0.1, 0.122, 0.205, 0.227]) k.add(at(torus(y < 0.15 ? 0.056 : 0.06, 0.012, 6, 14), 0, y, 0), 0x8a6238, { y: 0 });
    reel(k, 0.045); tipRing(k);
    let bend = 0;
    return { pose: (x) => { bend = x; }, hit: () => { for (const l of tuft) l.v += 5; }, tick: (t, dt) => { for (const l of tuft) { const s = spring(l, dt, bend * 0.1 + Math.sin(t * 1.5 + l.ph) * 0.012, 120, 5); l.b.rotation.set(-Math.sin(l.dir) * s, 0, Math.cos(l.dir) * s); } } };
  },
  // 🏓 탁구채 꼬치: 맞출 때 아래부터 하나씩 빙글
  rod_skewer(k) {
    k.butt = B;
    k.add(lathe([[0.0, -B], [0.034, -B], [0.042, -B + 0.025], [0.038, -B + 0.06], [0.028, -B + 0.085], [0.036, -0.12], [0.042, -0.02], [0.036, 0.1], [0.026, 0.16], [0.038, 0.19], [0.036, 0.225], [0.02, 0.24]], 10), (x, y) => mix(0xa9683a, 0x8f5530, (Math.sin(y * 80) + 1) / 2));
    k.add(taper(0.22, 2.5, 0.021, 0.006, 8, 26), (x, y) => mix(0xe0b67c, 0xcfa066, (Math.sin(y * 31 + x * 200) + 1) / 2));
    const P = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const y = 0.52 + i * 0.115, b = k.bone(0, y, 0), bone = b.userData.id, blue = [1, 0, 0, 1, 1, 0, 0][i], s = i % 2 ? 1 : -1;
      k.add(at(disc(0.098, 0.007, 20), 0, y + 0.0105, 0), blue ? 0x2f77c4 : 0xe0413c, { bone, rough: 0.6 }); k.add(at(disc(0.098, 0.007, 20), 0, y - 0.0105, 0), blue ? 0xe0413c : 0x2f77c4, { bone, rough: 0.6 }); k.add(at(disc(0.102, 0.015, 20), 0, y, 0), 0xe3bd86, { bone });
      k.add(at(box(0.11, 0.03, 0.036), s * 0.145, y, 0), 0xdcb27a, { bone }); k.add(at(box(0.022, 0.036, 0.044), s * 0.205, y, 0), 0xcb9c62, { bone });
      return { b, w: 0, wait: -1 };
    });
    reel(k, 0.024); tipRing(k);
    return { hit: (p) => { P.forEach((q, i) => { q.wait = i * 0.045; q.go = p ? 16 : 9; }); }, tick: (t, dt) => { for (const q of P) { if (q.wait >= 0) { q.wait -= dt; if (q.wait < 0) q.w = q.go; } q.b.rotation.y += q.w * dt; q.w *= Math.exp(-dt * 2.2); const h = Math.round(q.b.rotation.y / Math.PI) * Math.PI; if (q.w < 1.5) q.b.rotation.y += (h - q.b.rotation.y) * Math.min(1, dt * 4); } } };
  },
  // 🎋 대나무: 맞추면 잎이 팔랑
  rod_bamboo(k) {
    k.butt = B;
    const ys = [-B, 0.0, 0.24, 0.52, 0.82, 1.12, 1.42, 1.72, 2.02, 2.28, 2.5], r = (y) => 0.045 - (y + B) * 0.0128;
    for (let i = 0; i < ys.length - 1; i++) {
      const a = ys[i], b = ys[i + 1], m = (a + b) / 2;
      k.add(lathe([[r(a) * 1.1, a], [r(a) * 0.98, a + 0.02], [r(m) * 0.95, m], [r(b) * 1.0, b - 0.02], [r(b) * 1.1, b]], 9), (x, y, z) => mix(0x8fbf45, 0x6fa336, (Math.sin(Math.atan2(z, x) * 3 + i * 2) + 1) / 2));
      if (i) k.add(at(torus(r(a) * 1.02, 0.007, 5, 10), 0, a, 0), 0xcdbb74, { y: a });
    }
    k.add(at(disc(r(-B), 0.01, 9), 0, -B, 0), 0xdcd8a0, { y: 0 });
    const L = [[0.52, 1], [0.82, -1], [1.12, 1], [1.42, -1], [1.72, 1], [2.02, -1]].map(([y, s], i) => {
      const b = k.bone(s * r(y), y, 0), bone = b.userData.id, S = 1.25 - i * 0.09;
      for (const [a, len] of [[0.95, 0.15], [0.25, 0.13], [1.5, 0.09]]) { const dx = Math.cos(a) * s, dy = Math.sin(a), z = (a - 0.8) * 0.05; const p = (q, o = 0) => [s * r(y) + dx * len * S * q, y + dy * len * S * q - o, z * q]; k.add(tube([p(0), p(0.3, 0.002), p(0.65, 0.01), p(1, 0.026)], [0.004, 0.02 * S, 0.015 * S, 0.001], { sides: 4, flat: 0.22, ref: [-dy, dx, 0] }), a > 1 ? 0x86bb42 : 0x5f9a33, { bone }); }
      return { b, a: 0, v: 0, ph: i * 1.7, s };
    });
    reel(k, 0.043); tipRing(k);
    const fall = k.put(motes(8, { tex: SPR.leaf, add: false, size: 0.085, born: (o) => { o.k = 0; o.life = 0; }, move: (o, dt, t) => { if (o.life <= 0) { o.k = 0; return true; } o.life -= dt; o.y -= dt * 0.55; o.x += Math.sin(t * 5 + o.i * 2) * dt * 0.35; o.z += dt * 0.1; o.k = 1; return true; } }), 1.0);
    let nx = 0, bend = 0;
    return { pose: (x) => { bend = x; }, hit: (p) => { for (const l of L) l.v += 7; for (let i = 0; i < (p ? 3 : 1); i++) { const o = fall.userData.list[nx++ % 8]; Object.assign(o, { x: (Math.random() - 0.5) * 0.3, y: 0.9 + Math.random() * 0.8, z: 0, life: 1.5, c: Math.random() < 0.5 ? [0.35, 0.62, 0.2] : [0.6, 0.78, 0.3] }); } }, tick: (t, dt) => { for (const l of L) l.b.rotation.z = l.s * (spring(l, dt, -bend * 0.35 + Math.sin(t * 2 + l.ph) * 0.06, 90, 5)); } };
  },
  // 🎸 일렉기타: 맞추면 줄이 떨리며 빛남
  rod_guitar(k) {
    k.butt = 0.3; k.dx = 0.13;
    const sh = new THREE.Shape(); // 양쪽 뿔이 있는 몸통
    sh.moveTo(0, -0.3); sh.bezierCurveTo(0.13, -0.3, 0.205, -0.235, 0.19, -0.14); sh.bezierCurveTo(0.18, -0.08, 0.135, -0.06, 0.14, 0.0); sh.bezierCurveTo(0.143, 0.05, 0.185, 0.08, 0.165, 0.15); sh.bezierCurveTo(0.15, 0.185, 0.115, 0.17, 0.1, 0.13); sh.bezierCurveTo(0.085, 0.09, 0.06, 0.08, 0.04, 0.085); sh.lineTo(-0.04, 0.1);
    sh.bezierCurveTo(-0.06, 0.1, -0.085, 0.14, -0.1, 0.19); sh.bezierCurveTo(-0.12, 0.235, -0.175, 0.225, -0.18, 0.16); sh.bezierCurveTo(-0.185, 0.09, -0.145, 0.05, -0.148, 0.0); sh.bezierCurveTo(-0.15, -0.06, -0.195, -0.08, -0.2, -0.15); sh.bezierCurveTo(-0.205, -0.24, -0.13, -0.3, 0, -0.3);
    const o = { y: 0 };
    k.add(new THREE.ExtrudeGeometry(sh, { depth: 0.044, bevelEnabled: true, bevelThickness: 0.014, bevelSize: 0.012, bevelSegments: 2, curveSegments: 7 }).translate(0, 0, -0.022), (x, y, z) => mix(0xd01f26, 0xa3141c, (-y - 0.05) / 0.4), { ...o, rough: 0.16, glow: 0.04 });
    for (const f of [1, -1]) { // 앞·뒤 모두 꾸밈 (대어잡이에서는 뒤가 보임)
      const z = f * 0.04;
      for (const y of [0.02, -0.075]) { k.add(at(box(0.105, 0.045, 0.012), 0, y, z), 0xc4c9d1, { ...o, ...M }); k.add(at(box(0.088, 0.028, 0.016), 0, y, z), 0x8d949f, { ...o, ...M }); }
      k.add(at(box(0.1, 0.014, 0.014), 0, -0.14, z), 0xd8dce3, { ...o, ...M }); k.add(at(box(0.12, 0.024, 0.012), 0, -0.175, z), 0xc4c9d1, { ...o, ...M });
      for (const [x, y] of [[0.115, -0.1], [0.135, -0.16], [0.1, -0.215], [0.06, -0.24]]) k.add(at(disc(0.015, 0.02, 10), x, y, z, Math.PI / 2), 0xe0e4ea, { ...o, ...M });
    }
    k.add(new THREE.BoxGeometry(0.062, 1.0, 0.03, 1, 10, 1).translate(0, 0.6, 0), (x, y, z) => mix(Math.abs(z) > 0.012 ? 0x4a2f20 : 0xb98a56, 0, 0)); // 넥
    for (let i = 0; i < 15; i++) { const y = 0.14 + i * 0.062; for (const f of [1, -1]) k.add(at(box(0.062, 0.005, 0.004), 0, y, f * 0.017), 0xd9dde3, { y, ...M }); if (i % 3 === 2) k.add(at(disc(0.007, 0.004, 8), 0, y + 0.031, 0.0165, Math.PI / 2), 0xf4efe2, { y }); }
    const hs = new THREE.Shape(); hs.moveTo(-0.031, 0); hs.lineTo(0.031, 0); hs.lineTo(0.05, 0.06); hs.lineTo(0.042, 0.17); hs.lineTo(0.022, 0.2); hs.lineTo(-0.034, 0.18); hs.lineTo(-0.056, 0.06); hs.closePath();
    k.add(new THREE.ExtrudeGeometry(hs, { depth: 0.026, bevelEnabled: false }).translate(0, 1.09, -0.013), 0xd01f26, { y: 1.18, rough: 0.2 });
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.add(at(ball(0.012, 6, 5), s * 0.066, 1.14 + i * 0.045, 0), 0xd9dde3, { y: 1.18, ...M });
    // 헤드 위: 줄 4가닥이 가늘게 모여 끝까지
    k.add(taper(1.27, 2.5, 0.018, 0.005, 7, 14), 0xb9892f, { ...M });
    for (let s = 0; s < 4; s++) { const x0 = (s - 1.5) * 0.011; for (const f of s < 2 ? [1, -1] : [1]) { const p = []; for (let j = 0; j <= 30; j++) { const y = -0.14 + j * (2.62 / 30), q = Math.max(0, (y - 1.25) / 1.25); p.push([x0 * (1 - q * 0.75) * 1.15, y, f * (y < 1.1 ? 0.05 - Math.max(0, y) * 0.022 : 0.026 * (1 - q) + 0.004)]); } k.add(tube(p, 0.0028, { sides: 4 }), 0xffe9a8, { glow: 0.55 }); k.add(tube(p, 0.0034, { sides: 4 }), 0xffd86a, { glow: 2.2, ch: 1 }); } }
    reel(k, 0.04, { spool: 0xffeeb0, glow: 0.35 }); guides(k, (y) => 0.02, { ys: [1.36, 1.7, 2.05, 2.48], line: 0xfff0b8, fromR: 0.04 });
    k.aura = 0xffd86a;
    const nt = k.put(motes(7, { tex: SPR.note, size: 0.13, born: (o) => { o.life = 0; o.k = 0; }, move: (o, dt, t) => { if (o.life <= 0) { o.k = 0; return true; } o.life -= dt * 1.1; o.y += dt * 0.5; o.x += (o.vx + Math.sin(t * 6 + o.i) * 0.2) * dt; o.k = Math.min(1, o.life * 2); return true; } }), 0.4);
    let nx = 0, off = 0;
    return { hit: (p) => { for (let i = 0; i < (p ? 3 : 1); i++) Object.assign(nt.userData.list[nx++ % 7], { x: (Math.random() - 0.5) * 0.2, y: 0.1 + Math.random() * 0.5, z: 0.1, vx: (Math.random() - 0.5) * 0.7, life: 1, c: [[1, 0.8, 0.3], [1, 0.45, 0.4], [1, 1, 0.8]][(Math.random() * 3) | 0] }); }, miss: () => { off = 0.55; }, tick: (t, dt, s) => { off = Math.max(0, off - dt); const dim = off > 0 ? 0 : 1; k.ch[1] = Math.max(k.ch[1], s.charge * (0.75 + 0.25 * Math.sin(t * 40))) * dim; k.glow((0.16 + s.kick * 0.6 + s.charge * 0.75 + s.heat * 0.07 + Math.sin(t * 2) * 0.04) * dim); } }; // 기 모으면 줄이 점점 빛나고, 놓치면 잠깐 꺼짐
  },
  // 🎚️ 이퀄라이저: 불빛 8칸
  rod_eq(k) {
    k.butt = 0.3; k.dx = 0.03;
    const o = { y: 0 };
    k.add(at(box(0.13, 0.36, 0.095), 0, -0.11, 0), 0x8e8d8b, { ...o, ...M }); k.add(at(box(0.142, 0.03, 0.106), 0, -0.275, 0), 0x6f6e6e, { ...o, ...M }); k.add(at(box(0.142, 0.03, 0.106), 0, 0.06, 0), 0x7b7a7a, { ...o, ...M });
    for (const f of [1, -1]) {
      const z = f * 0.049; k.add(at(box(0.105, 0.17, 0.006), 0, -0.165, z), 0x35363b, o);
      k.add(at(disc(0.027, 0.03, 14), -0.01, -0.02, z + f * 0.01, Math.PI / 2), 0xc7c4bf, { ...o, ...M }); k.add(at(torus(0.03, 0.004, 5, 16), -0.01, -0.02, z + f * 0.004, Math.PI / 2), 0xffa53a, { ...o, glow: 1 });
      k.add(at(box(0.026, 0.014, 0.01), -0.02, -0.066, z), 0xff9a2e, { ...o, glow: 0.9 }); k.add(at(box(0.026, 0.014, 0.01), 0.018, -0.066, z), 0xd8d5cf, o);
      for (const [x, y] of [[-0.03, -0.14], [0.0, -0.19], [0.03, -0.155]]) { k.add(at(box(0.005, 0.13, 0.004), x, -0.165, z + f * 0.003), 0x17181c, o); k.add(at(box(0.024, 0.02, 0.018), x, y, z + f * 0.006), 0xd8d5cf, { ...o, ...M }); }
    }
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) k.add(at(disc(0.014, 0.018, 10), s * 0.072, -0.05 - i * 0.07, 0, 0, 0, Math.PI / 2), i ? 0x55555a : 0xc7c4bf, { ...o, ...M });
    k.add(taper(0.07, 0.42, 0.045, 0.04, 14, 2, true), 0x3a3634, { smooth: 1 }); for (const y of [0.1, 0.24, 0.42]) k.add(at(disc(0.052, 0.035, 14), 0, y, 0), 0x9a9694, { y, ...M });
    for (let i = 0; i < 5; i++) k.add(at(box(0.012 + (2 - Math.abs(i - 2)) * 0.012, 0.007, 0.01), 0, 0.155 + i * 0.014, 0.042), 0xffb347, { ...o, glow: 1 });
    const COL = [0xff9a26, 0xff7a3a, 0xff4f86, 0xff4fae, 0xe05cff, 0xf26adf, 0xffa53a, 0xffd23a], y0 = 0.45, h = 0.14, r = (y) => 0.038 - (y - 0.45) * 0.0145;
    for (let i = 0; i < 8; i++) { const a = y0 + i * h; k.add(taper(a + 0.01, a + h - 0.01, r(a), r(a + h), 12, 3), mix(COL[i], 0xffffff, 0.04), { ch: 2 + i, glow: 0.95, rough: 0.2, smooth: 1 }); k.add(at(disc(r(a) + 0.007, 0.024, 14), 0, a, 0), 0xb7b3b1, { y: a, ...M }); }
    const yT = y0 + 8 * h; k.add(at(disc(r(yT) + 0.007, 0.024, 14), 0, yT, 0), 0xb7b3b1, { y: yT, ...M });
    k.add(taper(yT, 2.5, 0.021, 0.006, 10, 10), (x, y) => mix(0xe9d8f2, 0xffe3d2, (y - yT) / 0.9), { rough: 0.1, glow: 0.22, smooth: 1 });
    reel(k, 0.046, { side: 0xb7b3b1, spool: 0xffc6a8, glow: 0.3 }); guides(k, (y) => (y < yT ? r(y) : 0.02 - (y - yT) * 0.014), { line: 0xffe0cc, ys: [1.01, 1.57, 2.05, 2.48], fromR: 0.05 });
    k.aura = 0xff7ab0;
    let lv = 1.5, off = 0;
    return { miss: () => { off = 0.55; }, tick: (t, dt, s) => { // 평소엔 낮게 까딱, 박자·맞춤에 솟고 달아오를수록(heat) 높이 머묾
      off = Math.max(0, off - dt); const want = off > 0 ? -1 : 1.6 + s.charge * 6 + s.heat * 1.5 + s.pulse * 1.4 + s.kick * (3.2 + s.heat * 0.4) + Math.sin(t * 5.1) * 0.7 + Math.sin(t * 7.7) * 0.5; lv += (want - lv) * Math.min(1, dt * (want > lv ? 22 : 7));
      for (let i = 0; i < 8; i++) k.ch[2 + i] = 0.13 + Math.max(0, Math.min(1, lv - i)) * 0.95;
      k.glow(0.16 + Math.min(1, lv / 8) * 0.5, s.heat > 2.4 ? 0xffd23a : s.heat > 1.4 ? 0xff6fb0 : 0xff9a50); } };
  },
  // 🌌 은하수: 대 속에 별이 흐르고, 맞추면 별똥별이 끝까지
  rod_galaxy(k) {
    k.butt = 0.3;
    const NV = 0x2b2a78, o = { y: 0 };
    k.add(lathe([[0.0, -0.3], [0.042, -0.29], [0.052, -0.25], [0.046, -0.23], [0.036, -0.21], [0.04, -0.1], [0.034, 0.0], [0.042, 0.13], [0.046, 0.15]], 12), (x, y, z) => mix(0x35349a, 0x1e1c58, (Math.sin(y * 70 + x * 90 + z * 60) + 1) / 2), { ...o, rough: 0.35 });
    k.add(lathe([[0.0, -0.312], [0.044, -0.3], [0.056, -0.262], [0.05, -0.24], [0.04, -0.232]], 14), GOLD, { ...o, ...M });
    for (const [d, y1] of [[1, 0.12], [-1, 0.12]]) k.add(tube(helix(-0.22, y1, 0.042, 0.043, d * 1.5, 40, 0.6), 0.0055, { sides: 5 }), GOLD, { ...o, ...M });
    for (const y of [-0.14, -0.02]) for (const s of [1, -1]) k.add(at(new THREE.TorusGeometry(0.016, 0.004, 5, 12, 4.6), 0, y, s * 0.043, 0, 0, y * 9), GOLD, { ...o, ...M });
    k.add(taper(0.15, 0.48, 0.046, 0.044, 12, 2), NV, { rough: 0.35 });
    for (const [y, r] of [[0.14, 0.056], [0.165, 0.05], [0.47, 0.056], [0.5, 0.062], [0.525, 0.05]]) k.add(at(disc(r, 0.022, 14), 0, y, 0), GOLD, { y, ...M });
    const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, r = i % 2 ? 0.02 : 0.046; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } st.closePath();
    for (const [x, z, ry] of [[-0.045, 0, -Math.PI / 2], [0, -0.045, Math.PI]]) k.add(at(new THREE.ExtrudeGeometry(st, { depth: 0.01, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 1 }), x, 0.32, z, 0, ry), 0xffd866, { ...o, glow: 1.1 });
    k.add(taper(0.52, 0.66, 0.034, 0.05, 6, 2), 0x201a70, { ch: 11, rough: 0.12 }); k.add(taper(0.66, 2.5, 0.05, 0.006, 6, 30), 0x201a70, { ch: 11, rough: 0.12 });
    reel(k, 0.047, { side: 0x34338e, spool: 0x8f7bff, band: GOLD, glow: 0.4 }); guides(k, (y) => 0.05 - (y - 0.66) * 0.0235, { color: 0x4a46b8, line: 0xcdb8ff, glow: 0.9 });
    k.aura = 0x7a5cff;
    k.put(motes(16, { tex: SPR.star, size: 0.075, born: (o) => { const a = Math.random() * 6.28, r = 0.07 + Math.random() * 0.12; Object.assign(o, { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 0.55 + Math.random() * 1.7, life: Math.random() * 2.4 + 0.6, max: 0, c: Math.random() < 0.5 ? [0.8, 0.75, 1] : [1, 0.95, 0.75] }); o.max = o.life; }, move: (o, dt) => { o.life -= dt; o.y += dt * 0.03; o.k = Math.sin((o.life / o.max) * Math.PI) * 0.95; return o.life > 0; } }), 0.7);
    const sh = k.put(glowSprite(0xfff3c0, 0.42, SPR.star), 0); let sy = 9; const segs = k.segs; // 별똥별: 마디를 옮겨 타며 휜 대를 따라감
    return { hit: () => { sy = 0.5; }, tick: (t, dt, s) => { k.glow(0.32 + s.kick * 0.45 + Math.sin(t * 1.4) * 0.05); sy += dt * 4.2; const on = sy < 2.5; sh.visible = on; if (on) { const i = Math.min(7, Math.floor(sy / 0.3125)); if (sh.parent !== segs[i]) segs[i].add(sh); sh.position.set(0, sy - i * 0.3125, 0.03); sh.material.rotation = t * 7; } } };
  },
  // 🪸 용왕의 산호: 진주 + 물방울
  rod_coral(k) {
    k.butt = 0.3; k.dx = 0.03;
    const o = { y: 0 }, pk = (x, y, z) => mix(0xf08a86, 0xd9625f, (Math.sin(x * 70 + y * 43 + z * 57) + 1) / 2), PG = { rough: 0.6 };
    k.add(lathe([[0.0, -0.31], [0.044, -0.3], [0.056, -0.27], [0.05, -0.245], [0.038, -0.235]], 14), GOLD, { ...o, ...M });
    k.add(lathe([[0.042, -0.24], [0.047, -0.15], [0.041, -0.04], [0.045, 0.08], [0.05, 0.2], [0.046, 0.34], [0.04, 0.5], [0.028, 0.62]], 9), pk, PG);
    for (const [a, b, ph, tn] of [[-0.24, 0.02, 0, 1.2], [-0.24, 0.0, 3.3, -0.9], [0.08, 0.24, 1, 0.9]]) k.add(tube(helix(a, b, 0.05, 0.05, tn, 26, ph), 0.009, { sides: 6 }), GOLD, { ...o, ...M });
    k.add(at(torus(0.052, 0.013, 6, 16), 0, 0.23, 0), GOLD, { ...o, ...M });
    const branch = (x0, y0, a, len, th, tilt = 0.55) => { // 가지: 갈라지는 산호 (모두 대 바깥으로)
      const dx = Math.cos(a), dz = Math.sin(a), y = y0 + len * 0.7, p = [[dx * 0.03, y0, dz * 0.03], [dx * (0.05 + len * tilt * 0.6), y0 + len * 0.35, dz * (0.05 + len * tilt * 0.6)], [dx * (0.05 + len * tilt), y, dz * (0.05 + len * tilt)], [dx * (0.05 + len * tilt * 1.05), y0 + len, dz * (0.05 + len * tilt * 1.05)]];
      k.add(tube(p, [th, th * 0.85, th * 0.72, th * 0.62], { sides: 6 }), pk, { ...PG, y: y0 });
      for (const [i, s] of [[1, 1], [2, -1]]) { const q = p[i], l = len * 0.42; k.add(tube([q, [q[0] + dx * l * 0.5 - dz * s * l * 0.35, q[1] + l * 0.45, q[2] + dz * l * 0.5 + dx * s * l * 0.35], [q[0] + dx * l * 0.6 - dz * s * l * 0.5, q[1] + l, q[2] + dz * l * 0.6 + dx * s * l * 0.5]], [th * 0.7, th * 0.62, th * 0.52], { sides: 6 }), pk, { ...PG, y: y0 }); }
    };
    branch(0, 0.36, Math.PI, 0.26, 0.02); branch(0, 0.4, 0.15, 0.22, 0.018); branch(0, 0.38, -Math.PI / 2, 0.24, 0.018); branch(0, 0.24, Math.PI + 0.5, 0.17, 0.016); branch(0, -0.1, -0.1, 0.19, 0.015); branch(0, 0.62, 2.6, 0.2, 0.013, 0.4); branch(0, 0.86, 0.3, 0.19, 0.012, 0.35); branch(0, 1.16, Math.PI, 0.16, 0.01, 0.35); // 위로 갈수록 작게
    const tw = (ph) => { const p = [], r = []; for (let i = 0; i <= 84; i++) { const q = i / 84, y = 0.42 + 2.08 * q, a = ph + q * 25, w = 0.026 * (1 - q) ** 0.85; p.push([Math.cos(a) * w, y, Math.sin(a) * w]); r.push(0.025 * (1 - q) + 0.0052); } return tube(p, r, { sides: 6 }); };
    k.add(tw(0), (x, y) => mix(0xf49a9a, 0xffd2cc, (y - 0.5) / 2), { rough: 0.2, glow: 0.12 }); k.add(tw(Math.PI), (x, y) => mix(0x5fdccd, 0xc8f6ee, (y - 0.5) / 2), { rough: 0.1, glow: 0.35 }); k.add(tw(Math.PI), 0x7ff5e6, { rough: 0.1, glow: 0.9, ch: 1 });
    for (const [a, y, r] of [[2.4, 0.2, 0.03], [0.6, -0.2, 0.028], [3.6, -0.12, 0.034], [2.2, -0.02, 0.018], [4.7, 0.02, 0.024], [-0.4, 0.44, 0.02], [4.2, 0.5, 0.022]]) k.add(at(ball(r, 14, 10), Math.cos(a) * 0.056, y, Math.sin(a) * 0.056), 0xfdf6f2, { y: Math.max(0, y), smooth: 1, rough: 0.12, glow: 0.22 });
    reel(k, 0.05, { side: GOLD, spool: 0x7fe3d6, knob: 0xf08a86, band: GOLD, glow: 0.35 }); guides(k, (y) => 0.045 * (1 - (y - 0.4) / 2.2) + 0.006, { color: GOLD, line: 0x9ff5ee });
    k.aura = 0x6ff0e0;
    let up = 0;
    k.put(motes(14, { tex: SPR.bubble, size: 0.07, born: (o) => { const a = Math.random() * 6.28; Object.assign(o, { a, r: 0.09 + Math.random() * 0.1, y: 0.15 + Math.random() * 1.9, life: 1 + Math.random() * 2.2, w: 0.5 + Math.random() }); o.max = o.life; }, move: (o, dt) => { o.life -= dt; o.a += dt * o.w * (1 + up * 5); o.y += dt * (0.13 + up * 0.7); o.x = Math.cos(o.a) * o.r; o.z = Math.sin(o.a) * o.r; o.k = Math.min(1, (o.max - o.life) * 4, o.life * 4); return o.life > 0; } }), 0.7);
    return { tick: (t, dt, s) => { up = s.kick; k.glow(0.22 + s.kick * 0.5 + Math.sin(t * 1.6) * 0.04); } };
  },
  // 🐋 핑퐁 고래 (신화)
  rod_whale(k) {
    k.butt = 0.3; k.dx = 0.02;
    const BL = 0x1f5c96, WH = 0xf3efe8, RD = 0xb02a3a, o = { y: 0 }, r = (y) => 0.042 * (1 - Math.max(0, y) / 2.95), mat = { rough: 0.3 };
    const bar = (a, b, c) => k.add(taper(a, b, r(a), r(b), 10, Math.max(1, Math.round((b - a) * 10))), c, mat);
    k.add(taper(-0.3, -0.19, 0.046, 0.044, 10, 1, true), BL, o); bar(-0.19, 0.14, WH); bar(0.14, 0.24, BL); bar(0.24, 0.42, RD); bar(0.42, 0.62, BL); bar(0.62, 0.72, RD); bar(0.72, 1.12, BL); bar(1.12, 1.62, WH); bar(1.62, 1.74, BL); bar(1.74, 2.02, WH); bar(2.02, 2.28, BL); bar(2.28, 2.5, WH);
    for (const [y, w, h] of [[-0.285, 0.012, 0.03], [-0.2, 0.008, 0.02], [0.14, 0.009, 0.024], [0.235, 0.014, 0.035], [0.42, 0.014, 0.035], [0.62, 0.01, 0.026], [0.72, 0.012, 0.03], [1.12, 0.011, 0.034], [1.62, 0.008, 0.026], [1.74, 0.006, 0.014], [2.02, 0.006, 0.022], [2.28, 0.005, 0.02]]) k.add(at(disc(r(y) + w, h, 14), 0, y, 0), GOLD, { y, ...M, glow: 0.08 });
    for (let i = 0; i < 4; i++) { const a = (i / 4) * 6.283 + 0.78; for (const [y, d] of [[-0.15, 1], [0.1, -1]]) k.add(at(new THREE.ConeGeometry(0.02, 0.07, 4), Math.cos(a) * 0.043, y + d * 0.01, Math.sin(a) * 0.043, d < 0 ? Math.PI : 0), GOLD, { ...o, ...M }); }
    // 소라 릴: 빛나는 금빛 무늬
    const y = 0.32, z = 0.135;
    k.add(at(box(0.034, 0.06, 0.07), 0, y, 0.06), GOLD, { ...o, ...M });
    for (const s of [-1, 1]) { const p = [], w = []; for (let i = 0; i <= 40; i++) { const q = i / 40, a = q * 13 + 2.2, R2 = 0.088 * (1 - q) ** 1.05; p.push([s * (0.022 + q * 0.034), y + Math.sin(a) * R2, z + Math.cos(a) * R2]); w.push(0.034 * (1 - q) + 0.006); } k.add(tube(p, w, { sides: 8 }), 0xc02f3b, { ...o, rough: 0.35, glow: 0.3 });
      for (let i = 1; i < 30; i += i < 14 ? 2 : 3) { const T = new THREE.Vector3(...p[i + 1]).sub(new THREE.Vector3(...p[i - 1])).normalize(), X = new THREE.Vector3(1, 0, 0), N = X.clone().cross(T).normalize(), c = [], R3 = w[i] * 1.03; X.crossVectors(T, N); for (let j = 0; j <= 10; j++) { const b = (j / 10) * 6.2832; c.push([p[i][0] + (X.x * Math.cos(b) + N.x * Math.sin(b)) * R3, p[i][1] + (X.y * Math.cos(b) + N.y * Math.sin(b)) * R3, p[i][2] + (X.z * Math.cos(b) + N.z * Math.sin(b)) * R3]); } k.add(tube(c, 0.0032, { sides: 3 }), 0xffc247, { ...o, glow: 1 }); } }
    k.add(at(disc(0.055, 0.05, 14), 0, y, z, 0, 0, Math.PI / 2), 0xffe2a0, { ...o, glow: 0.4 });
    const h = k.bone(0.075, y, z); k.handle = h; const bone = h.userData.id;
    k.add(at(disc(0.017, 0.03, 10), 0.076, y, z, 0, 0, Math.PI / 2), GOLD, { ...M, bone }); k.add(at(box(0.012, 0.11, 0.022), 0.086, y + 0.045, z), GOLD, { ...M, bone }); k.add(at(disc(0.018, 0.052, 8), 0.112, y + 0.1, z, 0, 0, Math.PI / 2), RD, { bone });
    guides(k, r, { color: GOLD, line: 0xffe8b0, ys: [0.95, 1.4, 1.88, 2.16, 2.48], fromR: 0.08 });
    // 물 띠 + 헤엄치는 고래 + 진홍·금 오라
    const rib = new THREE.Mesh(ribbonGeo(-0.42, 0.68, 0.17, 2.1, 0.045), waterMat(0x86ecf6, 0.6)); rib.userData.fx = true; k.segs[1].add(rib);
    k.aura = 0xff4a5a;
    const wh = makeWhale(); wh.scale.setScalar(0.46); k.segs[3].add(wh);
    k.put(motes(18, { size: 0.05, born: (o) => { const a = Math.random() * 6.28, q = 0.05 + Math.random() * 0.16; Object.assign(o, { x: Math.cos(a) * q, z: Math.sin(a) * q, y: Math.random() * 2.2, life: 0.8 + Math.random() * 1.6, c: Math.random() < 0.6 ? [1, 0.42, 0.36] : [1, 0.8, 0.35] }); o.max = o.life; }, move: (o, dt) => { o.life -= dt; o.y += dt * 0.1; o.k = Math.sin((o.life / o.max) * Math.PI); return o.life > 0; } }), 0.3);
    const drop = k.put(motes(16, { tex: SPR.bubble, size: 0.07, born: (o) => { o.life = 0; o.k = 0; }, move: (o, dt) => { if (o.life <= 0) { o.k = 0; return true; } o.life -= dt; o.vy -= dt * 3; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.k = Math.min(1, o.life * 3); return true; } }), 0.7);
    let nx = 0, a = 2.2, up = 0;
    return { hit: (p) => { up = p ? 1 : 0.6; const n = p ? 8 : 4; for (let i = 0; i < n; i++) { const q = Math.random() * 6.28; Object.assign(drop.userData.list[nx++ % 16], { x: wh.position.x + Math.cos(q) * 0.03, y: wh.position.y + 0.15, z: wh.position.z + Math.sin(q) * 0.03, vx: Math.cos(q) * 0.5, vz: Math.sin(q) * 0.5, vy: 1 + Math.random() * 0.7, life: 0.7, c: [0.75, 0.98, 1] }); } }, caught: () => { up = 1.6; }, tick: (t, dt, s) => {
      up = Math.max(0, up - dt * 1.6); a += dt * (0.75 + up * 3); // 손잡이 위쪽을 감고 돎 — 몸은 도는 방향으로
      const R3 = 0.25; wh.position.set(0.15 + Math.cos(a) * R3, 0.1 + Math.sin(a * 0.5) * 0.1 + up * 0.05, Math.sin(a) * R3); // 바깥쪽으로 치우쳐 돎 (얼굴을 안 가리게)
      wh.rotation.set(0, -a - Math.PI / 2, 0.12 + Math.sin(t * 2) * 0.08);
      wh.userData.tick(t, 1 + up); rib.rotation.y = -t * 0.9; rib.material.opacity = 0.5 + up * 0.25; k.glow(0.4 + s.kick * 0.5 + Math.sin(t * 1.8) * 0.08); } };
  },
};
export const hasRod = (id) => !!BUILD[id];
export const buildRodItem = (id) => Object.assign(buildRod(BUILD[id]), { id });
