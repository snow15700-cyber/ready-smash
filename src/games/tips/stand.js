// 📖 팁 구조물 (docs/dev/tips.md) — 모양 셋: book 펼친 책 · lamp 물음표 등 · easel 칠판. 앞 = +z, 바닥 = y 0. 진짜 불빛은 안 씀(빛 번짐 그림 + 바닥 불빛 그림)
import * as THREE from 'three';
import { TOON } from '../../outfits.js';

const C = { wood: 0x8a5a3c, wood2: 0xa97650, dark: 0x5a3b2a, stone: 0xa9a29b, stone2: 0x8d8682, iron: 0x39424f, snow: 0xf4f7fc, cover: 0x7c2f3a, gold: 0xe2b45c, page: 0xf7ecd2, edge: 0xdcc9a0, red: 0xd8493d };
const mats = new Map(), M = (c) => { if (!mats.has(c)) mats.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: TOON })); return mats.get(c); };
const amber = new THREE.MeshBasicMaterial({ color: 0xf08a1c }), lit = new THREE.MeshBasicMaterial({ color: 0xffd58a });
const put = (g, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, typeof m === 'number' ? M(m) : m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); q.castShadow = q.receiveShadow = m !== lit; g.add(q); return q; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), ball = (r) => new THREE.SphereGeometry(r, 18, 12);
const tube = (pts, r) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 28, r, 8);
const drift = (g, x, z, r, y = 0) => put(g, ball(r).scale(1, 0.3, 0.8), C.snow, x, y, z); // 밑에 쌓인 눈
const board = (w, h, d, r) => { const s = new THREE.Shape(), a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }); };

let glowTex = null;
function glow(g, x, y, z, s, k = 0.55) {
  if (!glowTex) { const c = document.createElement('canvas'); c.width = c.height = 128; const q = c.getContext('2d'), r = q.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,214,140,1)'); r.addColorStop(0.3, 'rgba(255,180,90,.42)'); r.addColorStop(1, 'rgba(255,160,70,0)'); q.fillStyle = r; q.fillRect(0, 0, 128, 128); glowTex = new THREE.CanvasTexture(c); glowTex.colorSpace = THREE.SRGBColorSpace; }
  const o = { map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: k }, a = new THREE.Sprite(new THREE.SpriteMaterial(o)); a.position.set(x, y, z); a.scale.setScalar(s); g.add(a);
  const f = new THREE.Mesh(new THREE.PlaneGeometry(s * 2.2, s * 2.2), new THREE.MeshBasicMaterial({ ...o, opacity: k * 0.42, polygonOffset: true, polygonOffsetFactor: -4 })); f.rotation.x = -Math.PI / 2; f.position.set(x, 0.05, z + 0.25); g.add(f);
}
function lantern(g, x, y, z, s = 1) { // y = 매단 고리
  const L = new THREE.Group(); L.position.set(x, y, z); L.scale.setScalar(s); g.add(L);
  put(L, new THREE.TorusGeometry(0.05, 0.012, 6, 14), C.iron, 0, -0.04, 0); put(L, new THREE.ConeGeometry(0.17, 0.14, 6), C.iron, 0, -0.15, 0); put(L, cyl(0.105, 0.085, 0.24, 6), lit, 0, -0.34, 0); put(L, cyl(0.13, 0.13, 0.035, 6), C.iron, 0, -0.475, 0);
  for (let i = 0; i < 6; i++) { const a = (i * Math.PI) / 3; put(L, cyl(0.011, 0.011, 0.25, 5), C.iron, Math.sin(a) * 0.112, -0.34, Math.cos(a) * 0.112); }
  put(L, ball(0.1).scale(1, 0.4, 1), C.snow, 0, -0.09, 0);
}

/* 위에 올리는 상징: 무슨 놀이인지 */
export const EMBLEM = {
  bobber(g) { put(g, new THREE.SphereGeometry(0.24, 22, 10, 0, 6.29, 0, Math.PI / 2), C.red, 0, 0.3, 0); put(g, new THREE.SphereGeometry(0.24, 22, 10, 0, 6.29, Math.PI / 2, Math.PI / 2), 0xfaf6ec, 0, 0.3, 0); put(g, cyl(0.245, 0.245, 0.035, 22), 0x2f3540, 0, 0.3, 0); put(g, cyl(0.03, 0.045, 0.26, 10), C.red, 0, 0.64, 0); put(g, ball(0.045), 0xfaf6ec, 0, 0.79, 0); put(g, cyl(0.03, 0.02, 0.1, 8), 0x2f3540, 0, 0.03, 0); },
  paddle(g) { const q = new THREE.Group(); q.position.y = 0.5; q.rotation.z = -0.35; g.add(q); put(q, cyl(0.29, 0.29, 0.05, 28), C.wood2, 0, 0.05, 0, Math.PI / 2); put(q, cyl(0.28, 0.28, 0.09, 28), C.red, 0, 0.06, 0, Math.PI / 2); put(q, box(0.52, 0.12, 0.1), C.wood2, 0, -0.2, 0).scale.x = 0.62; put(q, board(0.1, 0.32, 0.07, 0.03), C.wood, 0, -0.38, -0.035); put(g, ball(0.085), 0xfaf6ec, 0.36, 0.28, 0.08); },
  wheel(g) { put(g, new THREE.TorusGeometry(0.27, 0.042, 10, 30), 0x2f3540, 0, 0.36, 0); put(g, cyl(0.085, 0.085, 0.07, 16), C.gold, 0, 0.36, 0.01, Math.PI / 2); for (const a of [Math.PI / 2, -2.6, -0.54]) put(g, box(0.24, 0.05, 0.03), 0x59626f, Math.cos(a - Math.PI) * 0.15, 0.36 + Math.sin(a - Math.PI) * 0.15, 0, 0, 0, a); },
};
const TITLE = { bobber: '낚시', paddle: '탁구', wheel: '09시' };

/* 손으로 그린 듯한 그림 */
const SERIF = "'Gowun Batang', serif";
function doodle(q, kind, x, y, s, ink, accent) {
  q.save(); q.translate(x, y); q.scale(s, s); q.lineWidth = 5; q.lineCap = q.lineJoin = 'round'; q.strokeStyle = ink; q.fillStyle = accent; const P = (f, fill) => { q.beginPath(); f(); if (fill) q.fill(); q.stroke(); };
  if (kind === 'bobber') { P(() => { q.moveTo(-110, -90); q.quadraticCurveTo(40, -130, 60, -20); }); P(() => q.arc(60, 8, 27, Math.PI, 0), true); P(() => q.arc(60, 8, 27, 0, Math.PI)); for (const [a, b] of [[-120, 44], [-90, 72]]) P(() => { q.moveTo(a, b); for (let i = 0; i < 4; i++) q.quadraticCurveTo(a + 30 + i * 60, b - 20, a + 60 + i * 60, b); }); }
  if (kind === 'fish') { P(() => { q.moveTo(-90, 0); q.quadraticCurveTo(-10, -72, 74, 0); q.quadraticCurveTo(-10, 72, -90, 0); }, true); P(() => { q.moveTo(70, 0); q.lineTo(118, -38); q.lineTo(106, 0); q.lineTo(118, 38); q.closePath(); }, true); P(() => q.arc(-52, -8, 4, 0, 7)); P(() => q.arc(-60, 0, 38, -0.9, 0.9)); }
  if (kind === 'paddle') { P(() => q.arc(-10, -20, 58, 0, 7), true); P(() => { q.moveTo(-24, 38); q.lineTo(-24, 92); q.lineTo(4, 92); q.lineTo(4, 38); }); P(() => q.arc(86, -56, 14, 0, 7)); }
  if (kind === 'table') { P(() => { q.moveTo(-110, 20); q.lineTo(-60, -40); q.lineTo(60, -40); q.lineTo(110, 20); q.closePath(); }, true); P(() => { q.moveTo(-86, -8); q.lineTo(86, -8); q.moveTo(-90, 20); q.lineTo(-90, 70); q.moveTo(90, 20); q.lineTo(90, 70); }); }
  if (kind === 'wheel') { P(() => q.arc(0, 0, 66, 0, 7)); P(() => q.arc(0, 0, 18, 0, 7), true); P(() => { q.moveTo(-64, -8); q.lineTo(-18, 0); q.moveTo(64, -8); q.lineTo(18, 0); q.moveTo(0, 18); q.lineTo(0, 66); }); }
  if (kind === 'car') { P(() => { q.moveTo(-100, 26); q.lineTo(-96, -8); q.lineTo(-52, -16); q.lineTo(-26, -52); q.lineTo(40, -52); q.lineTo(66, -14); q.lineTo(102, -4); q.lineTo(102, 26); q.closePath(); }, true); for (const w of [-56, 58]) { q.fillStyle = '#fff6e0'; P(() => q.arc(w, 30, 20, 0, 7), true); } }
  q.restore();
}
const PAIR = { bobber: ['bobber', 'fish'], paddle: ['paddle', 'table'], wheel: ['wheel', 'car'] };
const paint = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const go = () => { f(c.getContext('2d')); t.needsUpdate = true; }; go(); document.fonts?.load(`700 60px ${SERIF}`, '낚시탁구길잡이').then(go).catch(() => {}); return t; };

export function book(kind = 'bobber') {
  const g = new THREE.Group(), ink = '#5b3d2b';
  put(g, cyl(0.62, 0.7, 0.16, 8), C.stone2, 0, 0.08, 0, 0, Math.PI / 8); put(g, cyl(0.48, 0.55, 0.16, 8), C.stone, 0, 0.24, 0, 0, Math.PI / 8); drift(g, -0.55, 0.2, 0.36); drift(g, 0.5, -0.32, 0.42);
  put(g, new THREE.LatheGeometry([[0.24, 0], [0.24, 0.07], [0.14, 0.14], [0.17, 0.36], [0.12, 0.56], [0.2, 0.68], [0.2, 0.76]].map((p) => new THREE.Vector2(...p)), 16), C.wood, 0, 0.32, 0);
  // 책상과 책: 읽는 사람 쪽으로 기울임
  const T = new THREE.Group(); T.position.set(0, 1.2, 0.02); T.rotation.x = 0.72; g.add(T);
  put(T, board(2.1, 1.42, 0.07, 0.08), C.wood2, 0, -0.1, 0, -Math.PI / 2); put(T, box(2.0, 0.09, 0.07), C.wood, 0, 0.06, 0.72);
  const W = 0.98, H = 1.24, top = (t) => 0.05 + 0.17 * (1 - Math.exp(-t * 8)) * (1 - 0.62 * t * t);
  for (const s of [-1, 1]) {
    put(T, board(W + 0.07, H + 0.1, 0.03, 0.05), C.cover, (s * (W + 0.05)) / 2, 0, 0, -Math.PI / 2);
    const sh = new THREE.Shape(); sh.moveTo(0, 0.03); for (let i = 0; i <= 20; i++) sh.lineTo((i / 20) * W * s, top(i / 20)); sh.lineTo(W * s, 0.03); put(T, new THREE.ExtrudeGeometry(sh, { depth: H, bevelEnabled: false }), new THREE.MeshToonMaterial({ color: C.edge, gradientMap: TOON, side: 2 }), 0, 0, -H / 2);
    for (let i = 1; i < 4; i++) put(T, box(0.006, 0.006, H), 0xb99d6c, s * (W + 0.002), 0.03 + (i * (top(1) - 0.03)) / 4, 0);
    const p = new THREE.PlaneGeometry(W, H, 20, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i) + W / 2, z = -a.getY(i), t = s > 0 ? x / W : 1 - x / W; a.setXYZ(i, s > 0 ? x : x - W, top(t) + 0.006, z); } p.computeVertexNormals();
    const tex = paint(640, 810, (q) => {
      const d = q.createLinearGradient(s > 0 ? 0 : 640, 0, s > 0 ? 170 : 470, 0); q.fillStyle = '#f8edd3'; q.fillRect(0, 0, 640, 810); d.addColorStop(0, '#c9ab78cc'); d.addColorStop(1, '#c9ab7800'); q.fillStyle = d; q.fillRect(0, 0, 640, 810);
      q.strokeStyle = '#c9a463'; q.lineWidth = 5; q.strokeRect(46, 46, 548, 718); q.textAlign = 'center'; q.fillStyle = ink;
      if (s < 0) { q.font = `700 108px ${SERIF}`; q.fillText(TITLE[kind], 320, 206); q.font = `700 66px ${SERIF}`; q.fillText('길잡이', 320, 296); doodle(q, PAIR[kind][0], 320, 540, 1.75, ink, '#e2806f'); }
      else { doodle(q, PAIR[kind][1], 320, 250, 1.75, ink, '#8fb9c9'); q.strokeStyle = '#8b6b4faa'; q.lineWidth = 12; q.lineCap = 'round'; [470, 440, 480, 300].forEach((w, i) => { q.beginPath(); q.moveTo(86, 480 + i * 66); q.lineTo(86 + w, 480 + i * 66); q.stroke(); }); }
    });
    put(T, p, new THREE.MeshToonMaterial({ map: tex, gradientMap: TOON, emissive: 0xffe2b0, emissiveMap: tex, emissiveIntensity: 0.3 }));
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) put(T, box(0.15, 0.045, 0.15), C.gold, x * 0.965, 0.022, z * 0.6); // 금 모서리
  put(T, board(0.09, 0.42, 0.012, 0.01), C.red, 0.16, 0.1, 0.72, -0.5);  // 갈피끈
  // 뒤 기둥: 굽은 쇠 팔에 등불, 꼭대기에 상징
  put(g, cyl(0.055, 0.075, 2.6, 10), C.iron, 0, 1.4, -0.62); put(g, ball(0.09), C.iron, 0, 2.68, -0.62); put(g, tube([[0, 2.35, -0.62], [0.45, 2.72, -0.5], [0.85, 2.62, -0.34], [0.92, 2.42, -0.3]], 0.03), C.iron); lantern(g, 0.92, 2.44, -0.3, 1.15); glow(g, 0.92, 2.05, -0.28, 2.0);
  put(g, cyl(0.17, 0.12, 0.08, 12), C.gold, 0, 2.74, -0.62); const e = new THREE.Group(); e.position.set(0, 2.78, -0.62); e.scale.setScalar(0.92); EMBLEM[kind](e); g.add(e); return g;
}
export function lamp(kind = 'bobber') {
  const g = new THREE.Group(); put(g, cyl(0.4, 0.48, 0.18, 8), C.stone, 0, 0.09, 0); drift(g, 0.38, 0.12, 0.3); drift(g, -0.3, -0.22, 0.34);
  put(g, new THREE.LatheGeometry([[0.2, 0], [0.2, 0.1], [0.11, 0.2], [0.085, 0.5], [0.07, 2.0], [0.1, 2.06], [0.16, 2.12], [0.16, 2.2]].map((p) => new THREE.Vector2(...p)), 14), C.iron, 0, 0.18, 0);
  put(g, tube([[-0.27, 0.46, 0], [-0.25, 0.68, 0], [0, 0.82, 0], [0.26, 0.66, 0], [0.2, 0.42, 0], [0.02, 0.27, 0], [0, 0.08, 0]].map(([x, y, z]) => [x, y + 2.68, z]), 0.08), amber); put(g, ball(0.1), amber, 0, 2.54, 0);
  put(g, new THREE.SphereGeometry(0.62, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffe6b8, transparent: true, opacity: 0.45, depthWrite: false }), 0, 2.98, 0).castShadow = false; put(g, new THREE.SphereGeometry(0.64, 20, 6, 0, 6.29, 0, 0.75), C.snow, 0, 2.985, 0); glow(g, 0, 2.98, 0, 2.8, 0.3);
  // 옆에 매단 나무판
  put(g, cyl(0.028, 0.028, 0.95, 8), C.iron, 0.42, 1.92, 0, 0, 0, Math.PI / 2); for (const x of [0.3, 0.8]) put(g, cyl(0.01, 0.01, 0.14, 5), C.iron, x, 1.85, 0);
  put(g, board(0.78, 0.6, 0.05, 0.06), C.wood2, 0.55, 1.48, -0.025); const t = paint(512, 394, (q) => { q.clearRect(0, 0, 512, 394); doodle(q, PAIR[kind][0], 256, 150, 1.15, '#fff3da', '#e2806f'); q.textAlign = 'center'; q.fillStyle = '#fff3da'; q.font = `700 78px ${SERIF}`; q.fillText(`${TITLE[kind]} 팁`, 256, 344); }); put(g, new THREE.PlaneGeometry(0.74, 0.57), new THREE.MeshBasicMaterial({ map: t, transparent: true }), 0.55, 1.48, 0.048).castShadow = false; return g;
}
export function easel(kind = 'bobber') {
  const g = new THREE.Group(), F = new THREE.Group(); F.position.set(0, 0.02, 0.3); F.rotation.x = -0.17; g.add(F);
  for (const s of [-1, 1]) put(F, box(0.1, 2.3, 0.08), C.wood, s * 0.72, 1.12, -0.05, 0, 0, s * 0.05); put(g, box(0.09, 2.2, 0.07), C.dark, 0, 1.04, -0.52, 0.3); put(F, box(1.62, 0.09, 0.2), C.wood, 0, 0.5, 0.06);
  put(F, board(1.62, 1.36, 0.06, 0.05), C.wood2, 0, 1.24, 0); const t = paint(1024, 850, (q) => { q.fillStyle = '#2f4a42'; q.fillRect(0, 0, 1024, 850); q.fillStyle = '#ffffff0c'; for (let i = 0; i < 26; i++) q.fillRect((i * 173) % 900, (i * 97) % 800, 200, 14); q.textAlign = 'center'; q.fillStyle = '#fff6e0'; q.font = `700 120px ${SERIF}`; q.fillText(`${TITLE[kind]} 길잡이`, 512, 168); doodle(q, PAIR[kind][0], 300, 440, 1.7, '#fff6e0', '#e2907f'); doodle(q, PAIR[kind][1], 730, 440, 1.5, '#fff6e0', '#8fc3d4'); q.font = `700 66px ${SERIF}`; ['초급', '중급', '고급'].forEach((w, i) => { q.fillStyle = ['#fff6e0', '#ffe09a', '#ffb7a0'][i]; q.fillText(w, 250 + i * 262, 756); }); });
  put(F, new THREE.PlaneGeometry(1.46, 1.21), new THREE.MeshToonMaterial({ map: t, gradientMap: TOON, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.25 }), 0, 1.24, 0.078);
  put(F, box(1.86, 0.06, 0.42), C.wood, 0, 2.06, 0.08, 0.32); put(F, board(1.84, 0.4, 0.05, 0.05), C.snow, 0, 2.1, 0.09, 0.32 - Math.PI / 2); for (const [x, c] of [[-0.4, 0xfaf6ec], [-0.22, 0xffd48a], [-0.06, 0xf09a86]]) put(F, cyl(0.022, 0.022, 0.13, 8), c, x, 0.57, 0.1, 0, 0, Math.PI / 2);
  put(F, tube([[0.76, 1.8, 0], [0.95, 1.92, 0.06], [1.08, 1.8, 0.08]], 0.025), C.iron); lantern(g, 1.08, 1.84, 0.1); glow(g, 1.08, 1.5, 0.12, 1.8); drift(g, -0.72, 0.36, 0.26); drift(g, 0.76, 0.3, 0.3); return g;
}
export const STANDS = { book, lamp, easel };
