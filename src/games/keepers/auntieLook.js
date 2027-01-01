// 🚚 푸드트럭 이모님 모습 (docs/dev/shopkeepers.md, 목표 그림 = docs/dev/ref/keepers/auntie-c.jpg, 사용자 C안)
// 뽀글머리 + 꽃무늬 두건 + 줄 달린 안경 · 초록 카디건 + 빨간 앞치마(꽃 주머니) + 목에 건 수건. 상점에는 없는 전용 옷
import * as THREE from 'three';
import { FACE_KIT, addFace, makeFace } from '../../faces.js';
import { HAT_KIT as H, addHat, makeHat } from '../../hats.js';
import { OUTFIT_KIT as K, addOutfit, canvasTex, makeOutfit, rng } from '../../outfits.js';
import { makeCharacter } from '../../scene.js';
import { hidePaddle } from '../fishing/world.js';

const { band, circle, FX, M, py, BY0, BY1, TW, lam, mesh } = K, { sin, cos, PI, sqrt, max, exp } = Math;
const ball = (r, a = 12, b = 9) => new THREE.SphereGeometry(r, a, b), V = (x, y, z) => new THREE.Vector3(x, y, z), at = (a, r, y) => [sin(a) * r, y, -cos(a) * r]; // a = 앞에서 벌어진 각(+ = 오른쪽)

// 다섯 잎 꽃 + 잎사귀 (캔버스)
function flower(g, x, y, r, petal, mid, leaf, rot = 0) {
  if (leaf) { g.fillStyle = leaf; for (const a of [0.5, 2.5]) { g.save(); g.translate(x, y); g.rotate(rot + a); g.beginPath(); g.ellipse(r * 1.3, 0, r * 0.62, r * 0.3, 0, 0, 7); g.fill(); g.restore(); } }
  g.fillStyle = petal; for (let i = 0; i < 5; i++) { const a = rot + (i / 5) * PI * 2 - PI / 2; g.beginPath(); g.arc(x + cos(a) * r * 0.58, y + sin(a) * r * 0.58, r * 0.46, 0, 7); g.fill(); }
  g.fillStyle = mid; g.beginPath(); g.arc(x, y, r * 0.32, 0, 7); g.fill();
}
// 몸 앞을 감싸는 천: 높이마다 반폭(각도)·반지름이 다름. rows = [높이, 반각, 반지름]
function wrapCloth(rows, seg = 22) {
  const p = [], uv = [], ix = [], y0 = rows[0][0], y1 = rows.at(-1)[0];
  rows.forEach(([y, half, r], j) => { for (let i = 0; i <= seg; i++) { const u = i / seg; p.push(...at((u * 2 - 1) * half, r, y)); uv.push(0.5 + ((u * 2 - 1) * half) / 2.4, (y - y0) / (y1 - y0)); if (j && i) { const a = j * (seg + 1) + i, b = a - seg - 1; ix.push(b - 1, a - 1, b, a - 1, a, b); } } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// 길을 따라가는 도톰한 천 띠 (수건). 바깥쪽 = 몸 가운데에서 멀어지는 쪽
function strip(pts, hw, ht, n = 44, c = 10) {
  const cv = new THREE.CatmullRomCurve3(pts), p = [], uv = [], ix = [], up = V(0, 0, 0), w = V(0, 0, 0), q = V(0, 0, 0);
  for (let j = 0; j <= n; j++) {
    const o = cv.getPointAt(j / n), t = cv.getTangentAt(j / n); up.set(o.x, max(0, o.y - 0.81), o.z).normalize(); up.addScaledVector(t, -up.dot(t)).normalize(); w.crossVectors(t, up);
    for (let i = 0; i <= c; i++) { const a = (i / c) * PI * 2, e = j === 0 || j === n ? 0.001 : 1, sx = Math.sign(cos(a)) * Math.abs(cos(a)) ** 0.45, sy = Math.sign(sin(a)) * Math.abs(sin(a)) ** 0.7; q.copy(o).addScaledVector(w, sx * hw * (e < 1 ? 0.96 : 1)).addScaledVector(up, sy * ht * e); p.push(q.x, q.y, q.z); uv.push((i / c) * 2, (j / n) * 8); if (j && i) { const k = j * (c + 1) + i, b = k - c - 1; ix.push(b - 1, b, k - 1, k - 1, b, k); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/* ── 옷 ── */
addOutfit('keep_auntie', (root) => {
  K.skin(root, (g) => {
    band(g, BY0, BY1, '#f6f5f1'); band(g, 0.37, BY1, '#4d9950'); // 흰 몸 + 초록 카디건
    for (let x = 0, i = 0; x < TW; x += TW / 64, i++) { g.fillStyle = i % 2 ? 'rgba(20,60,25,.16)' : 'rgba(255,255,255,.07)'; g.fillRect(x, 0, TW / 128, py(0.42)); } // 세로 골지
    g.strokeStyle = 'rgba(20,60,25,.16)'; g.lineWidth = M(0.004); for (let y = 0.44; y < BY1; y += 0.02) for (let x = 0; x < TW; x += TW / 32) { g.beginPath(); g.moveTo(x, py(y + 0.008)); g.lineTo(x + TW / 64, py(y)); g.lineTo(x + TW / 32, py(y + 0.008)); g.stroke(); } // 뜨개 무늬
    band(g, 0.37, 0.42, '#418846'); for (let x = 0; x < TW; x += TW / 72) { g.fillStyle = 'rgba(15,50,20,.25)'; g.fillRect(x, py(0.42), TW / 190, M(0.05)); } // 밑단 고무뜨기
    g.fillStyle = '#f6ead8'; g.beginPath(); g.ellipse(FX, py(0.99), M(0.15), M(0.092), 0, 0, 7); g.fill(); g.strokeStyle = '#418846'; g.lineWidth = M(0.016); g.stroke(); // 안에 입은 크림색 옷
    band(g, 0.575, 0.61, '#c92f2f'); // 앞치마 허리끈
  });
  const tex = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#e03a37'; g.fillRect(0, 0, w, h); const r = rng(5); for (let i = 0; i < 1500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,0,0,.06)' : 'rgba(255,255,255,.05)'; g.fillRect(r() * w, r() * h, 3, 3); } g.fillStyle = 'rgba(110,0,0,.25)'; g.fillRect(0, h - 14, w, 3); g.fillRect(0, 12, w, 3); });
  const red = lam('#fff', { map: tex, side: THREE.DoubleSide });
  mesh(wrapCloth([[0.235, 1.12, 0.203], [0.34, 1.09, 0.2], [0.46, 1.05, 0.197], [0.56, 1.0, 0.195], [0.62, 0.88, 0.194], [0.68, 0.72, 0.194], [0.74, 0.62, 0.194], [0.79, 0.58, 0.194]]), red, 0, 0, 0, root);
  const pk = canvasTex(512, 256, (g, w, h) => { g.fillStyle = '#e03a37'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(110,0,0,.3)'; g.fillRect(0, 20, w, 5); flower(g, w / 2, h * 0.54, 84, '#f58a80', '#ffc85a', '#4f9a45', 0); });
  pk.repeat.set(2, 1); pk.offset.set(-0.5, 0); mesh(wrapCloth([[0.37, 0.5, 0.2], [0.385, 0.58, 0.208], [0.45, 0.6, 0.21], [0.52, 0.6, 0.206]], 16), lam('#fff', { map: pk, side: THREE.DoubleSide }), 0, 0, 0, root); // 도톰한 꽃 주머니
  for (const s of [-1, 1]) { const b = mesh(new THREE.TorusGeometry(0.02, 0.007, 6, 14), lam('#c92f2f'), s * 0.022, 0.592, 0.192, root); b.scale.y = 0.75; b.rotation.z = s * 0.3; } // 뒤 리본
  const terry = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h); const r = rng(8); for (let i = 0; i < 1400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(120,120,135,.10)' : 'rgba(255,255,255,.7)'; g.fillRect(r() * w, r() * h, 3, 3); } }); terry.wrapS = terry.wrapT = THREE.RepeatWrapping;
  const side = [[0.56, 0.205, 0.67], [0.57, 0.206, 0.74], [0.6, 0.205, 0.81], [0.7, 0.19, 0.89], [1.0, 0.155, 0.95], [1.6, 0.125, 0.985], [2.4, 0.118, 1.0]], P = [...side.map(([a, r, y]) => V(...at(a, r, y))), V(...at(PI, 0.118, 1.005)), ...side.slice().reverse().map(([a, r, y]) => V(...at(-a, r, y)))];
  mesh(strip(P, 0.045, 0.014), lam('#fff', { map: terry, side: THREE.DoubleSide }), 0, 0, 0, root); // 목에 건 수건
  mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.007, 12).rotateX(PI / 2), lam('#8a5a34'), 0.012, 0.862, -0.182, root).rotation.x = -0.3; // 카디건 단추
});

/* ── 머리 · 두건 · 안경 ── */
addHat('keep_auntie', (g) => {
  const hair = lam('#5b3425', { flatShading: true }), curl = (a, y, r, out = 0) => { const R = sqrt(max(0.0004, 0.172 ** 2 - y * y)) + out, m = mesh(new THREE.IcosahedronGeometry(r * 1.14, 1), hair, ...at(a, R, y), g); m.rotation.set(a * 5, y * 40, a * 3); };
  for (let i = -3; i <= 3; i++) curl(i * 0.29, 0.128 - Math.abs(i) * 0.015, 0.035 - Math.abs(i) * 0.0008, 0.008); // 이마 앞머리
  for (const s of [-1, 1]) { [[1.14, 0.055, 0.031], [1.36, 0.015, 0.033], [1.62, 0.04, 0.036], [1.62, -0.03, 0.04], [1.72, -0.088, 0.038], [2.0, 0.0, 0.04], [2.08, -0.065, 0.04], [2.16, -0.12, 0.036], [2.5, -0.01, 0.04], [2.56, -0.08, 0.04], [2.66, -0.135, 0.034], [2.96, -0.04, 0.04], [2.98, -0.11, 0.038]].forEach(([a, y, r]) => curl(s * a, y, r, 0.026)); mesh(ball(0.03), lam('#f6f5f1'), s * 0.158, -0.03, -0.03, g).scale.set(0.6, 1.15, 0.8); } // 옆·뒤 뽀글 · 귀
  const cloth = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#fbeecf'; c.fillRect(0, 0, w, h); const r = rng(31), C = ['#e2483f', '#f2836b', '#f3b63c', '#e2483f']; for (let y = 0, n = 0; y < 6; y++) for (let x = 0; x < 11; x++, n++) { const X = ((x + (y % 2) * 0.5 + 0.25 + (r() - 0.5) * 0.25) * w) / 11, Y = ((y + 0.5 + (r() - 0.5) * 0.25) * h) / 6, s = 25 + r() * 10; for (const d of [-w, 0, w]) flower(c, X + d, Y, s, C[n % 4], n % 4 === 2 ? '#d9552f' : '#ffd66b', '#5d9a4c', r() * 6); } });
  const top = H.grp(g, 0, 0.012, 0.008); top.rotation.x = 0.43; const M1 = lam('#fff', { map: cloth, side: THREE.DoubleSide });
  const geo = new THREE.SphereGeometry(0.226, 48, 20, 0, PI * 2, 0, PI * 0.45), q = geo.attributes.position; for (let i = 0; i < q.count; i++) { const k = max(0, 1 - q.getY(i) / 0.12), a = Math.atan2(q.getX(i), -q.getZ(i)); q.setY(i, q.getY(i) * 1.02 - k * 0.085 * max(0, -cos(a))); const e = k * exp(-(((Math.abs(a) - 1.72) / 0.26) ** 2)); q.setX(i, q.getX(i) * (1 + k * 0.05 + e * 0.36)); q.setY(i, q.getY(i) - e * 0.06); } geo.computeVertexNormals(); mesh(geo, M1, 0, 0, 0, top); // 머리를 덮은 두건 (뒤가 더 내려오고, 귀 위 두 끝이 뾰족하게 벌어짐)
  const tri = (w, h) => { const s = new THREE.PlaneGeometry(w, h, 4, 6), p = s.attributes.position; for (let i = 0; i < p.count; i++) { const v = 0.5 - p.getY(i) / h; p.setX(i, p.getX(i) * (1 - v * 0.9)); p.setZ(i, sin(v * 2.4) * 0.02); } const q = s.attributes.uv; for (let i = 0; i < q.count; i++) q.setXY(i, 0.1 + q.getX(i) * w * 0.8, 0.2 + q.getY(i) * h * 1.6); s.translate(0, -h / 2, 0); s.computeVertexNormals(); return s; };
  const knot = H.grp(g, 0, -0.105, 0.232), plain = lam('#f0c98f', { map: cloth, side: THREE.DoubleSide }); mesh(ball(0.026), plain, 0, 0, 0, knot).scale.set(1.2, 0.9, 0.8);
  for (const s of [-1, 1]) { const t = mesh(tri(0.095, 0.16), M1, s * 0.014, 0, 0.004, knot); t.rotation.set(0.2, 0, s * 0.95); } // 뒤 매듭 · 끝자락
  // 동그란 안경 + 구슬 줄
  const wire = lam('#8d8377'), r = 0.046, ex = 0.064, ey = -0.01, ez = -0.172, tube = (pts, t) => mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, t, 5), wire, 0, 0, 0, g);
  tube([V(-ex + r, ey + 0.008, ez - 0.004), V(0, ey + 0.016, ez - 0.01), V(ex - r, ey + 0.008, ez - 0.004)], 0.0038);
  for (const s of [-1, 1]) {
    const l = mesh(new THREE.TorusGeometry(r, 0.0042, 6, 30), wire, s * ex, ey, ez + 0.012, g); l.rotation.y = -s * 0.3; const hx = s * (ex + r * 0.97);
    tube([V(hx, ey + 0.012, ez + 0.03), V(s * 0.15, ey + 0.01, -0.09), V(s * 0.172, ey + 0.005, -0.03)], 0.0036);
    const line = new THREE.CatmullRomCurve3([V(s * 0.13, ey + 0.004, -0.128), V(s * 0.148, -0.07, -0.128), V(s * 0.152, -0.135, -0.11), V(s * 0.168, -0.152, -0.07), V(s * 0.178, -0.12, -0.03)]), bead = [lam('#c79a6b'), lam('#e6d5b4')];
    for (let i = 0; i <= 17; i++) mesh(new THREE.IcosahedronGeometry(0.0062, 0), bead[i % 2], ...line.getPointAt(i / 17).toArray(), g);
  }
});

/* ── 얼굴: 웃는 눈 · 눈썹 · 볼 · 웃음 주름 ── */
const { EL, ER, INK } = FACE_KIT, arc = (g, x0, y0, cx, cy, x1, y1, w, c = INK) => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(cx, cy, x1, y1); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
addFace('keep_auntie', { frames: 3, anim: 'blink', draw(g, f) {
  for (const [[x, y0], s] of [[EL, -1], [ER, 1]]) { const y = y0 + 16; // 앞머리·안경 사이에 눈썹이 보이게 눈을 조금 내림
   
    circle(g, x + s * 30, y + 58, 34, 'rgba(244,150,130,.55)'); arc(g, x - 24, y - 84 + s * 5, x, y - 104, x + 24, y - 84 - s * 5, 9, '#4a2c20');
    if (f === 1) arc(g, x - 24, y + 4, x, y + 10, x + 24, y + 4, 9); else arc(g, x - 24, y + 12, x, y - 24, x + 24, y + 12, 10);
    arc(g, 256 + s * 62, 284, 256 + s * 74, 300, 256 + s * 66, 318, 4, 'rgba(150,100,85,.6)');
  }
  if (f === 2) { g.beginPath(); g.moveTo(222, 304); g.quadraticCurveTo(256, 312, 290, 304); g.quadraticCurveTo(284, 350, 256, 350); g.quadraticCurveTo(228, 350, 222, 304); g.fillStyle = '#7c2b2b'; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); circle(g, 256, 338, 12, '#f08a8a'); } // 활짝 (장난·간식 건넬 때)
  else arc(g, 226, 312, 256, 342, 286, 312, 9);
} });

export function dressAuntie(c) { c.setOutfit(makeOutfit('keep_auntie', c)); c.setHat(makeHat('keep_auntie', c)); c.setFace(makeFace('keep_auntie')); return c; }
export function makeAuntie() { const c = dressAuntie(makeCharacter('#e0333c')); hidePaddle(c); c.setTag?.(null); return c; }
