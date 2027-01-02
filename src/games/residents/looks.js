// 🏘️ AI 주민 여덟 명의 옷·머리·얼굴 (docs/dev/residents.md 2장). 게임 아이템과 같은 방식(outfits.js·hats.js 도우미), 상점에는 없음
// 옷 색은 두 가지(가·나): makeOutfit('res_caster0' | 'res_caster1'). 움직이지 않는 조각은 재질별로 합쳐 둠(그리는 횟수 줄이기)
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { FACE_KIT as F, addFace } from '../../faces.js';
import { HAT_KIT as H, addHat } from '../../hats.js';
import { OUTFIT_KIT as K, addOutfit, canvasTex, rng } from '../../outfits.js';

const { band, circle, FX, M, py, BY0, BY1, TW, lam, mesh } = K, { sin, cos, PI, abs, sqrt } = Math, V2 = (a) => a.map((p) => new THREE.Vector2(...p));
const ball = (r, a = 16, b = 12) => new THREE.SphereGeometry(r, a, b), at = (a, r, y) => [sin(a) * r, y, -cos(a) * r]; // a = 앞에서 벌어진 각(+ = 오른쪽)
const poly = (g, c, P) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](FX + M(x), py(y))); g.closePath(); g.fill(); };
const line = (g, c, w, P) => { g.strokeStyle = c; g.lineWidth = M(w); g.lineCap = g.lineJoin = 'round'; g.beginPath(); P.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](FX + M(x), py(y))); g.stroke(); };
// 도형 여러 개를 한 조각으로: put(도형, 자리, 돌리기, 크기) … done(재질, 부모)
export function pack() {
  const L = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  return { put(geo, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) { const g = geo.index ? geo.toNonIndexed() : geo; g.applyMatrix4(m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(...r)), new THREE.Vector3(...[].concat(s, s, s).slice(0, 3)))); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); L.push(g); return this; },
    done(mat, parent) { return mesh(mergeGeometries(L), mat, 0, 0, 0, parent); } };
}
const two = (c, o = {}) => lam(c, { side: THREE.DoubleSide, ...o });
const skirt = (root, P, mat, n = 40) => mesh(new THREE.LatheGeometry(V2(P), n), mat, 0, 0, 0, root); // 아래로 퍼지는 천
const wrap = (r0, r1, y0, y1, half, n = 28) => new THREE.CylinderGeometry(r1, r0, y1 - y0, n, 1, true, PI - half, half * 2); // 앞을 감싸는 천 (가운데 높이에 둘 것)
const tube = (P, r, n = 30, c = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p))), n, r, c);
const torus = (r, t, n = 40, arc = PI * 2) => new THREE.TorusGeometry(r, t, 8, n, arc);
const cloth = (c, seed, a = 0.035) => canvasTex(256, 256, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); const r = rng(seed); for (let i = 0; i < 1300; i++) { g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a})`; g.fillRect(r() * w, r() * h, 3, 3); } });
const duo = (id, colors, build) => colors.forEach((C, i) => addOutfit(`res_${id}${i}`, (root) => build(root, C)));

/* ── 🎤 해설위원: 방송국 블레이저 + 줄무늬 넥타이 · 넘긴 머리 + 중계 헤드셋 ── */
duo('caster', [{ coat: '#27448c', dark: '#1b3270', tie: '#e2483d', pants: '#d9d2c2' }, { coat: '#c8433a', dark: '#9c2f2a', tie: '#2f5fb0', pants: '#39405a' }], (root, C) => {
  K.skin(root, (g) => {
    band(g, BY0, BY1, C.coat); K.grain(g, 0.36, BY1, 1400, 3, 'rgba(255,255,255,.05)'); band(g, BY0, 0.36, C.pants); K.shoes(g, '#5b3a28', '#2f2018', 0.065);
    poly(g, '#fffdf7', [[-0.1, BY1], [0.1, BY1], [0, 0.63]]); poly(g, C.tie, [[-0.022, 0.91], [0.022, 0.91], [0.034, 0.7], [0, 0.645], [-0.034, 0.7]]); poly(g, C.tie, [[-0.026, 0.95], [0.026, 0.95], [0.016, 0.9], [-0.016, 0.9]]);
    g.save(); g.beginPath(); [[-0.022, 0.91], [0.022, 0.91], [0.034, 0.7], [0, 0.645], [-0.034, 0.7]].forEach(([x, y]) => g.lineTo(FX + M(x), py(y))); g.clip(); for (let y = 0.6; y < 0.96; y += 0.045) line(g, '#ffe3a1', 0.009, [[-0.06, y], [0.06, y + 0.05]]); g.restore();
    for (const s of [-1, 1]) { poly(g, C.dark, [[s * 0.07, BY1], [s * 0.15, BY1], [s * 0.145, 0.84], [s * 0.115, 0.82], [s * 0.13, 0.79], [0, 0.62]]); line(g, 'rgba(0,0,0,.25)', 0.004, [[s * 0.1, 0.5], [s * 0.19, 0.5]]); }
    line(g, 'rgba(0,0,0,.28)', 0.005, [[0, 0.62], [0.012, 0.37]]); for (const y of [0.57, 0.49]) { circle(g, FX + M(0.03), py(y), M(0.013), '#f3c552'); circle(g, FX + M(0.027), py(y + 0.003), M(0.005), '#fff0bd'); }
    circle(g, FX - M(0.15), py(0.74), M(0.028), '#f3c552'); circle(g, FX - M(0.15), py(0.74), M(0.02), C.dark); K.star(g, FX - M(0.15), py(0.74), M(0.015), M(0.007), '#f3c552');
  });
  pack().put(torus(0.186, 0.009), [0, 0.365, 0], [PI / 2, 0, 0]).done(lam(C.dark), root);
});
addHat('res_caster', (g) => {
  const hair = lam('#2f2320'), p = pack(); p.put(H.capGeo(0.173, PI * 0.52, 32, 14), [0, 0.008, 0.014], [0.5, 0, 0]);
  for (let i = 0; i < 6; i++) { const a = -0.95 + i * 0.36; p.put(ball(0.052, 12, 9), [sin(a) * 0.108 + 0.012, 0.135 + cos(a) * 0.014, -0.075 - cos(a) * 0.03], [0.5, a * 0.5, -0.5], [1.15, 0.62, 1.35]); } // 옆으로 넘긴 앞머리
  p.done(hair, g);
  pack().put(torus(0.19, 0.012, 30, PI), [0, 0.0, 0.01]).put(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 20), [0.176, -0.01, 0.01], [0, 0, PI / 2]).put(new THREE.CylinderGeometry(0.052, 0.052, 0.036, 20), [-0.176, -0.01, 0.01], [0, 0, PI / 2]).put(tube([[-0.19, -0.03, 0], [-0.185, -0.075, -0.07], [-0.13, -0.095, -0.135], [-0.075, -0.09, -0.17]], 0.006)).done(lam('#2b2f3a'), g);
  pack().put(ball(0.024, 12, 9), [-0.068, -0.089, -0.175]).put(new THREE.CylinderGeometry(0.035, 0.035, 0.006, 20), [0.196, -0.01, 0.01], [0, 0, PI / 2]).put(new THREE.CylinderGeometry(0.035, 0.035, 0.006, 20), [-0.196, -0.01, 0.01], [0, 0, PI / 2]).done(lam('#f2683c'), g);
});

/* ── 🧘 탁구 도사: 도포 + 허리띠 · 상투 + 흰 눈썹 + 긴 수염 ── */
duo('master', [{ robe: '#f3ead6', trim: '#3d5a80', sash: '#c8553d' }, { robe: '#a9c3b4', trim: '#4c3a5e', sash: '#e0a33c' }], (root, C) => {
  K.skin(root, (g) => { band(g, BY0, BY1, C.robe); poly(g, '#fffdf6', [[-0.07, BY1], [0.07, BY1], [0, 0.86]]); line(g, C.trim, 0.03, [[-0.1, BY1], [0.09, 0.6]]); line(g, C.trim, 0.03, [[0.1, BY1], [0.02, 0.83]]); });
  skirt(root, [[0.252, 0.035], [0.24, 0.1], [0.216, 0.3], [0.196, 0.48], [0.186, 0.6]], two('#fff', { map: cloth(C.robe, 4) }));
  pack().put(torus(0.25, 0.011), [0, 0.04, 0], [PI / 2, 0, 0]).put(wrap(0.256, 0.192, 0.04, 0.58, 0.07, 3), [0, 0.31, 0], [0, 0.18, 0]).done(two(C.trim), root);
  pack().put(torus(0.19, 0.018), [0, 0.585, 0], [PI / 2, 0, 0], [1, 1, 1.5]).put(ball(0.03, 12, 9), [-0.06, 0.585, -0.195]).put(new THREE.BoxGeometry(0.032, 0.26, 0.01), [-0.083, 0.45, -0.212], [0.12, 0.3, -0.1]).put(new THREE.BoxGeometry(0.032, 0.2, 0.01), [-0.04, 0.475, -0.215], [0.12, 0.15, 0.12]).done(lam(C.sash), root);
});
addHat('res_master', (g) => {
  const p = pack(); p.put(H.capGeo(0.17, PI * 0.5, 30, 12), [0, 0.012, 0.016], [0.62, 0, 0]).put(ball(0.052), [0, 0.2, 0.03], [0, 0, 0], [1, 1.15, 1]).put(new THREE.ConeGeometry(0.02, 0.05, 8), [0, 0.265, 0.03]); // 상투
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.put(ball(0.017, 9, 7), [s * (0.062 + i * 0.026), 0.058 - i * i * 0.011, -0.158 + i * 0.011], [0, 0, -s * (0.2 + i * 0.5)], [1.35, 0.62, 0.8]); // 긴 눈썹
  for (const s of [-1, 1]) p.put(ball(0.026, 10, 8), [s * 0.035, -0.07, -0.16], [0, 0, -s * 0.5], [1.5, 0.6, 0.7]); // 콧수염
  for (const [x, y, z, r, l, a] of [[0, -0.19, -0.168, 0.06, 2.1, 0], [-0.055, -0.145, -0.145, 0.05, 1.7, 0.2], [0.055, -0.145, -0.145, 0.05, 1.7, -0.2], [-0.105, -0.09, -0.11, 0.036, 1.6, 0.3], [0.105, -0.09, -0.11, 0.036, 1.6, -0.3], [0, -0.33, -0.18, 0.03, 2.2, 0]]) p.put(ball(r, 12, 9), [x, y, z], [0.12, 0, a], [1, l, 0.7]);
  p.done(lam('#fbfaf5'), g);
  pack().put(torus(0.056, 0.01, 18), [0, 0.165, 0.028], [PI / 2, 0, 0]).put(new THREE.CylinderGeometry(0.006, 0.006, 0.17, 8), [0, 0.205, 0.03], [0, 0.4, PI / 2]).done(lam('#9a5f35'), g);
});

/* ── 🕵️ 탐정: 깃 세운 트렌치코트 · 중절모 + 붙인 콧수염 ── */
duo('sleuth', [{ coat: '#cfa873', dark: '#a87f4c', hat: '#7a5638', tie: '#8e2f3c' }, { coat: '#6f7f8f', dark: '#4f5e6e', hat: '#3e4754', tie: '#d9a441' }], (root, C) => {
  K.skin(root, (g) => { band(g, BY0, BY1, C.coat); band(g, BY0, 0.2, '#4a3d38'); K.shoes(g, '#33241c', '#1d1410', 0.065); poly(g, '#fffaf0', [[-0.075, BY1], [0.075, BY1], [0, 0.8]]); poly(g, C.tie, [[-0.02, 0.94], [0.02, 0.94], [0.02, 0.86], [0, 0.815], [-0.02, 0.86]]); line(g, C.dark, 0.006, [[-0.035, 0.8], [-0.03, 0.5]]); for (const y of [0.76, 0.66]) for (const s of [-1, 1]) circle(g, FX + M(s * 0.055 + 0.02), py(y), M(0.014), '#5d4128'); });
  const t = two('#fff', { map: cloth(C.coat, 7) }), open = 0.1, P = V2([[0.245, 0.13], [0.228, 0.28], [0.204, 0.44], [0.19, 0.54]]);
  mesh(new THREE.LatheGeometry(P, 40, PI + open, PI * 2 - open * 2), t, 0, 0, 0, root); // 앞이 살짝 벌어진 코트 자락
  const k = pack(); for (const s of [-1, 1]) { k.put(wrap(0.15, 0.205, 0, 0.135, 0.62, 10), [0, 0.965, 0.012], [0, s * 1.02, 0]); k.put(new THREE.BoxGeometry(0.085, 0.022, 0.07), [s * 0.155, 0.9, 0], [0, 0, -s * 0.75]); } k.put(wrap(0.15, 0.215, 0, 0.145, 1.5, 24), [0, 0.965, 0.012], [0, PI, 0]); // 세운 깃 + 어깨 띠
  k.done(t, root);
  pack().put(torus(0.192, 0.017), [0, 0.545, 0], [PI / 2, 0, 0], [1, 1, 1.4]).put(new THREE.BoxGeometry(0.035, 0.11, 0.012), [0.075, 0.48, -0.2], [0.1, -0.35, 0.18]).done(lam(C.dark), root);
  pack().put(torus(0.026, 0.006, 4), [0, 0.545, -0.214], [0, 0, PI / 4]).done(lam('#f0c661'), root);
});
[['#7a5638', '#3b2a1e'], ['#3e4754', '#d9a441']].forEach(([c, b], i) => addHat('res_sleuth' + i, (g) => {
  const h = H.grp(g, 0, 0.055, 0.005); h.rotation.set(0.1, 0, -0.07); const brim = new THREE.LatheGeometry(V2([[0.15, 0.012], [0.2, 0.0], [0.255, -0.005], [0.262, 0.004], [0.2, 0.014], [0.15, 0.03]]), 44), P = brim.attributes.position;
  for (let j = 0; j < P.count; j++) { const x = P.getX(j), z = P.getZ(j), r = Math.hypot(x, z); if (r > 0.17) P.setY(j, P.getY(j) + (r - 0.17) * (abs(x) / r) ** 2 * 0.55 - (z < 0 ? (r - 0.17) * (z / r) ** 2 * 0.35 : 0)); } brim.computeVertexNormals(); // 옆은 올라가고 앞은 내려감
  const crown = new THREE.LatheGeometry(V2([[0.0001, 0.145], [0.06, 0.155], [0.11, 0.158], [0.134, 0.14], [0.148, 0.06], [0.158, 0.0]]), 40), Q = crown.attributes.position; for (let j = 0; j < Q.count; j++) { const y = Q.getY(j), x = Q.getX(j), z = Q.getZ(j); if (y > 0.1) { Q.setY(j, y - Math.max(0, 1 - abs(x) / 0.05) * 0.035); if (z < 0) Q.setX(j, x * 0.8); } } crown.computeVertexNormals();
  pack().put(brim).put(crown).done(two('#fff', { map: cloth(c, 11, 0.05) }), h); pack().put(new THREE.CylinderGeometry(0.153, 0.16, 0.034, 40, 1, true), [0, 0.03, 0]).done(two(b), h);
  const p = pack(); p.put(H.capGeo(0.168, PI * 0.56, 28, 12), [0, 0, 0.012], [0.85, 0, 0]); for (const s of [-1, 1]) for (let j = 0; j < 3; j++) p.put(ball(0.019 - j * 0.004, 9, 7), [s * (0.018 + j * 0.022), -0.062 + j * j * 0.006, -0.162 + j * 0.006], [0, 0, s * (0.15 + j * 0.3)], [1.3, 0.75, 0.6]); p.done(lam('#4a3022'), g); // 뒷머리 + 콧수염
}));

/* ── 📦 택배 기사: 조끼 유니폼 + 허리 가방 · 챙 모자 ── */
duo('courier', [{ vest: '#2c9c8f', dark: '#1f766d', shirt: '#fff4d9', hi: '#ffd23f' }, { vest: '#f08a3c', dark: '#c5651f', shirt: '#35507e', hi: '#fff1b8' }], (root, C) => {
  K.skin(root, (g) => {
    band(g, BY0, BY1, C.shirt); band(g, 0.34, 0.9, C.vest); poly(g, C.shirt, [[-0.07, 0.91], [0.07, 0.91], [0, 0.76]]); for (const s of [-1, 1]) poly(g, C.vest, [[s * 0.05, 0.89], [s * 0.14, 0.89], [s * 0.15, BY1], [s * 0.1, BY1]]);
    for (const y of [0.62, 0.46]) { band(g, y, y + 0.05, C.hi); band(g, y + 0.018, y + 0.032, '#fdfdf6'); } line(g, 'rgba(0,0,0,.3)', 0.006, [[0, 0.76], [0, 0.34]]); band(g, BY0, 0.34, '#3b4257'); K.shoes(g, '#f4f1ea', '#e2574a', 0.075);
    g.fillStyle = '#fffdf6'; g.fillRect(FX - M(0.15), py(0.82), M(0.07), M(0.05)); g.fillStyle = C.dark; g.fillRect(FX - M(0.14), py(0.805), M(0.05), M(0.008)); g.fillRect(FX - M(0.14), py(0.79), M(0.035), M(0.008));
  });
  pack().put(torus(0.185, 0.013), [0, 0.35, 0], [PI / 2, 0, 0], [1, 1, 1.5]).put(new THREE.BoxGeometry(0.13, 0.085, 0.06), [0.15, 0.345, -0.15], [0, -0.8, 0]).done(lam('#5b4636'), root);
});
[['#2c9c8f', '#ffd23f'], ['#f08a3c', '#35507e']].forEach(([c, b], i) => addHat('res_courier' + i, (g) => {
  const h = H.grp(g, 0, 0.03, 0.006); h.rotation.x = 0.16; const p = pack(); p.put(H.capGeo(0.178, PI * 0.5, 36, 14), [0, 0, 0], [0, 0, 0], [1, 0.95, 1]).put(ball(0.014, 8, 6), [0, 0.17, 0]); p.done(lam('#fff', { map: cloth(c, 5, 0.04) }), h);
  const s = new THREE.Shape(); s.absellipse(0, 0.1, 0.135, 0.15, 0, PI); s.lineTo(0.135, 0.1); pack().put(new THREE.ExtrudeGeometry(s, { depth: 0.01, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 20 }), [0, 0.012, 0], [-PI / 2 - 0.12, 0, 0]).done(lam(b), h); // 챙
  const logo = canvasTex(128, 128, (x, w) => { x.fillStyle = '#fffdf6'; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill(); x.fillStyle = '#b98550'; x.fillRect(32, 42, 64, 48); x.fillStyle = '#8e6136'; x.fillRect(32, 42, 64, 12); x.fillStyle = '#ffe2a8'; x.fillRect(58, 42, 12, 48); }); mesh(new THREE.CircleGeometry(0.04, 24), lam('#fff', { map: logo, transparent: true }), 0, 0.083, -0.169, h).rotation.set(-0.47, PI, 0, 'YXZ');
  const q = pack(); q.put(H.capGeo(0.168, PI * 0.56, 26, 10), [0, 0, 0.012], [0.9, 0, 0]); for (const [a, y] of [[1.2, -0.01], [1.5, -0.03], [-1.2, -0.01], [-1.5, -0.03]]) q.put(new THREE.ConeGeometry(0.03, 0.07, 6), at(a, 0.162, y), [PI - 0.2, 0, a * 0.2]); q.done(lam('#6b4128'), g);
}));

/* ── ☕ 핫초코 할머니: 누빔 외투 + 뜨개 숄 · 은빛 쪽 찐 머리 + 동그란 안경 ── */
duo('granny', [{ coat: '#b99bd0', dark: '#8f6fae', shawl: '#f0bd5b', fr: '#d99a35' }, { coat: '#d9788a', dark: '#b2536a', shawl: '#f4e6cf', fr: '#d8c19c' }], (root, C) => {
  K.skin(root, (g) => { band(g, BY0, BY1, C.coat); K.shoes(g, '#8a5a3c', '#f2e5cf', 0.09); });
  const P = [[0.206, 0.085]]; for (let i = 0; i < 6; i++) { const y = 0.1 + i * 0.1, r = 0.222 - i * 0.005; P.push([r - 0.014, y], [r + 0.006, y + 0.025], [r + 0.01, y + 0.05], [r + 0.004, y + 0.078], [r - 0.012, y + 0.098]); } P.push([0.17, 0.78]);
  const quilt = canvasTex(512, 64, (g, w, h) => { g.fillStyle = C.coat; g.fillRect(0, 0, w, h); for (let i = 0; i < 24; i++) { const c = (i * w) / 24; g.fillStyle = 'rgba(70,35,90,.16)'; g.fillRect(c, 0, 3, h); } }); skirt(root, P, two('#fff', { map: quilt }), 44); // 올록볼록 누빔
  const knit = canvasTex(512, 256, (g, w, h) => { g.fillStyle = C.shawl; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,70,20,.28)'; g.lineWidth = 3; for (let y = 6; y < h; y += 16) for (let x = 0; x < w; x += 16) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8, y + 9); g.lineTo(x + 16, y); g.stroke(); } g.fillStyle = C.fr; g.fillRect(0, h - 52, w, 9); g.fillRect(0, h - 34, w, 5); });
  skirt(root, [[0.238, 0.66], [0.232, 0.72], [0.218, 0.8], [0.19, 0.88], [0.15, 0.95], [0.112, 0.985]], two('#fff', { map: knit }), 44);
  const f = pack(); for (let i = 0; i < 30; i++) f.put(new THREE.CylinderGeometry(0.0065, 0.009, 0.05, 5), at((i / 30) * PI * 2, 0.241, 0.64)); f.done(lam(C.fr), root); // 술
  pack().put(ball(0.03, 14, 10), [0, 0.9, -0.178], [0, 0, 0], [1, 1, 0.5]).put(ball(0.015, 10, 8), [0, 0.9, -0.196]).done(lam(C.dark), root);
});
addHat('res_granny', (g) => {
  const p = pack(); p.put(H.capGeo(0.174, PI * 0.52, 32, 14), [0, 0.008, 0.016], [0.52, 0, 0]).put(ball(0.07), [0, 0.165, 0.075], [0, 0, 0], [1.1, 0.95, 1]); // 쪽
  for (let i = -3; i <= 3; i++) p.put(ball(0.04, 12, 9), at(i * 0.34, 0.15, 0.1 - abs(i) * 0.022), [0, 0, 0], [1.1, 0.8, 0.9]); for (const s of [-1, 1]) p.put(ball(0.04, 12, 9), [s * 0.158, -0.015, -0.03], [0, 0, 0], [0.7, 1.1, 1]); p.done(lam('#dcdde6'), g);
  const w = pack(); for (const s of [-1, 1]) w.put(torus(0.046, 0.0055, 26), [s * 0.057, -0.012, -0.172], [0.05, -s * 0.32, 0]).put(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 6), [s * 0.135, -0.008, -0.1], [PI / 2, 0, s * 0.42]); w.put(torus(0.012, 0.004, 10, PI), [0, -0.01, -0.18]); w.done(lam('#b5742f'), g);
  pack().put(new THREE.CylinderGeometry(0.005, 0.005, 0.2, 8), [0, 0.18, 0.075], [0, 0.3, PI / 2 + 0.2]).put(ball(0.016, 10, 8), [-0.1, 0.16, 0.045]).done(lam('#d9534a'), g);
});

/* ── 🎸 무명 가수: 술 달린 스웨이드 재킷 + 목도리 · 긴 곱슬머리 + 털모자 ── */
duo('singer', [{ coat: '#a8683a', dark: '#7e4a26', scarf: '#3f8fa6', jean: '#4c6b9a' }, { coat: '#3e4a6b', dark: '#2b3450', scarf: '#e0913a', jean: '#8c8f99' }], (root, C) => {
  K.skin(root, (g) => { band(g, BY0, BY1, C.coat); K.grain(g, 0.36, BY1, 1600, 9, 'rgba(255,230,200,.07)'); poly(g, '#f5efe2', [[-0.08, BY1], [0.08, BY1], [0.05, 0.38], [-0.05, 0.38]]); line(g, C.dark, 0.008, [[-0.08, BY1], [-0.05, 0.38]]); line(g, C.dark, 0.008, [[0.08, BY1], [0.05, 0.38]]); band(g, BY0, 0.37, C.jean); for (const s of [-1, 1]) line(g, 'rgba(255,255,255,.25)', 0.004, [[s * 0.06, 0.34], [s * 0.1, 0.3], [s * 0.1, 0.24]]); K.shoes(g, '#6b4128', '#3d2415', 0.09); });
  const f = pack(); for (let i = 0; i < 26; i++) { const a = 0.42 + (i / 25) * (PI * 2 - 0.84); f.put(new THREE.BoxGeometry(0.013, 0.085, 0.006), at(a, 0.189, 0.665), [0, -a, 0]); f.put(new THREE.BoxGeometry(0.013, 0.06, 0.006), at(a, 0.189, 0.345), [0, -a, 0]); } f.put(wrap(0.187, 0.187, 0.7, 0.718, PI - 0.4, 40), [0, 0.709, 0], [0, PI, 0]); f.done(two(C.dark), root); // 술
  const s = pack(); s.put(torus(0.118, 0.04, 30), [0, 0.965, 0], [PI / 2, 0, 0], [1, 1, 0.85]).put(new THREE.BoxGeometry(0.075, 0.24, 0.022), [0.085, 0.835, -0.172], [0.06, -0.45, 0.08]); s.done(lam('#fff', { map: canvasTex(64, 64, (g, w) => { g.fillStyle = C.scarf; g.fillRect(0, 0, w, w); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, 8, w, 7); g.fillRect(0, 40, w, 7); }) }), root);
});
[['#d9a441', '#b9822a'], ['#b9473d', '#8f302a']].forEach(([c, d], i) => addHat('res_singer' + i, (g) => {
  const p = pack(); p.put(H.capGeo(0.172, PI * 0.6, 30, 12), [0, 0, 0.014], [0.72, 0, 0]); // 어깨까지 오는 곱슬머리
  for (let j = 0; j < 9; j++) { const a = 1.15 + (j / 8) * (PI * 2 - 2.3); for (let k = 0; k < 4; k++) p.put(ball(0.048 - k * 0.003, 10, 8), at(a + (k % 2 ? 0.08 : -0.06), 0.152 + k * 0.007 + (k % 2) * 0.014, -0.02 - k * 0.052)); } p.done(lam('#5a3a26'), g);
  const h = H.grp(g, 0, 0.045, 0.012); h.rotation.set(0.22, 0, 0.06); const rib = canvasTex(256, 32, (x, w, q) => { x.fillStyle = c; x.fillRect(0, 0, w, q); x.fillStyle = 'rgba(90,50,0,.22)'; for (let u = 0; u < w; u += 10) x.fillRect(u, 0, 4, q); });
  mesh(new THREE.LatheGeometry(V2([[0.174, 0.0], [0.166, 0.045], [0.14, 0.1], [0.1, 0.143], [0.05, 0.166], [0.0001, 0.17]]), 40), lam('#fff', { map: rib }), 0, 0, 0, h); pack().put(torus(0.172, 0.021, 40), [0, 0.01, 0], [PI / 2, 0, 0], [1, 1, 1.35]).done(lam(d), h);
}));

/* ── 📰 소문 기자: 체크 조끼 + 나비넥타이 · 빵모자에 꽂은 기자증 ── */
duo('reporter', [{ vest: '#7d5a3c', ck: '#a67c55', shirt: '#fdf6e6', bow: '#d5453e', pants: '#5a6270' }, { vest: '#4b7a5c', ck: '#6ea07e', shirt: '#fde9c4', bow: '#3d56a6', pants: '#6d4f3a' }], (root, C) => {
  K.skin(root, (g) => {
    band(g, BY0, BY1, C.shirt); for (let x = 0; x < TW; x += TW / 40) { g.fillStyle = 'rgba(90,110,160,.13)'; g.fillRect(x, 0, M(0.006), py(0.36)); } band(g, 0.37, 0.84, C.vest); for (let y = 0.38; y < 0.84; y += 0.05) { g.fillStyle = C.ck; g.globalAlpha = 0.45; g.fillRect(0, py(y + 0.018), TW, M(0.018)); } for (let x = 0; x < TW; x += TW / 24) { g.fillStyle = C.ck; g.fillRect(x, py(0.84), M(0.018), M(0.47)); } g.globalAlpha = 1;
    poly(g, C.shirt, [[-0.1, 0.85], [0.1, 0.85], [0, 0.64]]); for (const s of [-1, 1]) poly(g, C.vest, [[s * 0.07, 0.83], [s * 0.15, 0.83], [s * 0.16, BY1], [s * 0.1, BY1]]); line(g, 'rgba(0,0,0,.3)', 0.005, [[0, 0.64], [0, 0.37]]); K.buttons(g, 0.4, 0.62, 3, '#f0c661', 0.011); band(g, BY0, 0.37, C.pants); K.shoes(g, '#7b4a2c', '#f2e5cf', 0.065);
  });
  const b = pack(); for (const s of [-1, 1]) b.put(new THREE.ConeGeometry(0.034, 0.066, 4), [s * 0.037, 0.935, -0.158], [0, PI / 4, s * PI / 2], [1, 1, 0.6]); b.put(ball(0.016, 10, 8), [0, 0.935, -0.165]); b.done(lam(C.bow), root);
});
[['#8f6b48', '#6d4f33'], ['#3f5a7d', '#2d4360']].forEach(([c, d], i) => addHat('res_reporter' + i, (g) => {
  const q = pack(); q.put(H.capGeo(0.169, PI * 0.56, 28, 12), [0, 0, 0.012], [0.78, 0, 0]); for (const a of [-0.75, -0.45, -0.15, 0.2]) q.put(ball(0.034, 10, 8), at(a, 0.147, 0.085), [0, 0, a], [0.9, 1.1, 0.7]); q.done(lam('#c0793a'), g);
  const h = H.grp(g, 0.004, 0.08, 0.016); h.rotation.set(0.14, 0, -0.1); const t = lam('#fff', { map: cloth(c, 15, 0.08) }); pack().put(ball(0.205, 32, 16), [0, 0.04, 0.005], [0, 0, 0], [1.02, 0.44, 1.02]).put(ball(0.018, 10, 8), [0, 0.13, 0]).done(t, h);
  const s = new THREE.Shape(); s.absellipse(0, 0.1, 0.13, 0.105, 0, PI); s.lineTo(0.13, 0.1); pack().put(new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2, curveSegments: 18 }), [0, 0.0, -0.01], [-PI / 2 - 0.16, 0, 0]).done(lam(d), h);
  const card = canvasTex(160, 110, (x, w, k) => { x.fillStyle = '#fffdf4'; x.fillRect(0, 0, w, k); x.fillStyle = '#d5453e'; x.fillRect(0, 0, w, 22); x.fillStyle = '#2b2522'; x.font = "800 62px 'Pretendard Variable', sans-serif"; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('기자', w / 2, 68); }), m = mesh(new THREE.PlaneGeometry(0.115, 0.08), two('#fff', { map: card }), ...at(0.62, 0.208, 0.085), h); m.rotation.set(0.12, PI - 0.62, 0.22, 'YXZ');
}));

/* ── 😴 졸린 시인: 긴 외투 + 끌리는 목도리 · 베레모 + 눈을 덮는 머리 ── */
duo('poet', [{ coat: '#3f6b5c', dark: '#2c5044', scarf: '#e8b9a0', knit: '#f5ead6' }, { coat: '#6a5585', dark: '#4e3c66', scarf: '#a9d2c8', knit: '#f3e3e6' }], (root, C) => {
  K.skin(root, (g) => { band(g, BY0, BY1, C.coat); poly(g, C.knit, [[-0.1, BY1], [0.1, BY1], [0.07, 0.2], [-0.07, 0.2]]); for (let x = -0.09; x < 0.1; x += 0.016) line(g, 'rgba(120,90,60,.14)', 0.004, [[x, BY1], [x * 0.75, 0.2]]); band(g, BY0, 0.2, '#5d5563'); K.shoes(g, '#e9a7b4', '#fff3ee', 0.09); }); // 분홍 실내화
  const open = 0.36, t = two('#fff', { map: cloth(C.coat, 21) }); mesh(new THREE.LatheGeometry(V2([[0.25, 0.085], [0.232, 0.28], [0.208, 0.5], [0.192, 0.68], [0.186, 0.8]]), 40, PI + open, PI * 2 - open * 2), t, 0, 0, 0, root);
  const k = pack(); for (const s of [-1, 1]) k.put(new THREE.BoxGeometry(0.055, 0.2, 0.014), [s * 0.1, 0.8, -0.168], [0.05, -s * 0.5, s * 0.22]).put(new THREE.BoxGeometry(0.085, 0.07, 0.014), [s * 0.158, 0.36, -0.17], [0.08, -s * 0.75, 0]); k.done(lam(C.dark), root);
  const s = pack(); s.put(torus(0.122, 0.044, 30), [0, 0.96, 0], [PI / 2, 0, 0], [1, 1, 0.9]).put(new THREE.BoxGeometry(0.085, 0.62, 0.02), [-0.085, 0.63, -0.212], [-0.06, 0.4, -0.03]).put(new THREE.BoxGeometry(0.085, 0.36, 0.02), [0.095, 0.76, -0.2], [0.0, -0.45, 0.06]); s.done(lam('#fff', { map: canvasTex(64, 128, (g, w, h) => { g.fillStyle = C.scarf; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.5)'; for (let y = 6; y < h; y += 32) g.fillRect(0, y, w, 9); }) }), root);
});
[['#8e3b46', '#6f2a35'], ['#3c4f7a', '#2b3a5c']].forEach(([c, d], i) => addHat('res_poet' + i, (g) => {
  const q = pack(); q.put(H.capGeo(0.172, PI * 0.56, 30, 12), [0, 0, 0.012], [0.62, 0, 0]); for (const [a, y, r, l] of [[-0.7, 0.075, 0.042, 1.5], [-0.42, 0.07, 0.044, 1.5], [-0.12, 0.085, 0.042, 1.25], [0.18, 0.095, 0.04, 1.1], [0.5, 0.09, 0.04, 1.3], [1.15, 0.0, 0.04, 1.5], [-1.15, 0.0, 0.04, 1.5]]) q.put(ball(r, 10, 8), at(a, 0.143, y), [0, -a, a * 0.5], [0.8, l, 0.6]); q.done(lam('#3a3440'), g);
  const h = H.grp(g, 0.03, 0.115, 0.02); h.rotation.set(0.1, 0, -0.3); pack().put(ball(0.19, 32, 14), [0, 0.02, 0], [0, 0, 0], [1.08, 0.34, 1.05]).put(new THREE.CylinderGeometry(0.008, 0.01, 0.04, 8), [0, 0.095, 0]).done(lam('#fff', { map: cloth(c, 18, 0.06) }), h); pack().put(torus(0.152, 0.014, 36), [0, -0.022, 0], [PI / 2, 0, 0]).done(lam(d), h);
}));

/* ── 얼굴 ── */
const { INK, EL, ER, MOUTH } = F, arc = (g, x, y, w, h, t) => { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y + h, x + w, y); g.lineWidth = t; g.strokeStyle = INK; g.stroke(); };
const mouth = (g, w, h, y = MOUTH[1]) => { g.beginPath(); g.moveTo(256 - w, y - 12); g.quadraticCurveTo(256, y - 18, 256 + w, y - 12); g.quadraticCurveTo(256 + w * 0.9, y + h, 256, y + h); g.quadraticCurveTo(256 - w * 0.9, y + h, 256 - w, y - 12); g.fillStyle = INK; g.fill(); g.beginPath(); g.ellipse(256, y + h * 0.68, w * 0.55, h * 0.26, 0, 0, 7); g.fillStyle = '#ff7a8a'; g.fill(); };
const cheek = (g) => { for (const x of [112, 400]) { const r = g.createRadialGradient(x, 282, 4, x, 282, 42); r.addColorStop(0, 'rgba(255,120,140,.55)'); r.addColorStop(1, 'rgba(255,120,140,0)'); g.fillStyle = r; g.beginPath(); g.arc(x, 282, 44, 0, 7); g.fill(); } };
const eyes = (g, r = 17) => [EL, ER].forEach(([x, y]) => { F.circle(g, x, y, r, INK); F.circle(g, x - r * 0.3, y - r * 0.35, r * 0.3, '#fff'); });
const one = (id, draw) => addFace('res_' + id, { frames: 1, draw });
one('shout', (g) => { eyes(g, 19); F.line(g, [[122, 160], [190, 150]], 11); F.line(g, [[390, 160], [322, 150]], 11); mouth(g, 42, 46); });
one('calm', (g) => { for (const [x, y] of [EL, ER]) arc(g, x, y, 34, 20, 10); });
one('ache', (g) => { for (const [e, s] of [[EL, 1], [ER, -1]]) { F.line(g, [[e[0] - s * 26, e[1] - 18], [e[0] + s * 18, e[1]], [e[0] - s * 26, e[1] + 18]], 10); } });
one('snoop', (g) => { F.circle(g, EL[0], EL[1] + 4, 16, INK); g.beginPath(); g.ellipse(ER[0], ER[1], 32, 34, 0, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); F.circle(g, ER[0] - 4, ER[1] + 3, 13, INK); F.line(g, [[116, 176], [196, 190]], 12); F.line(g, [[318, 150], [396, 138]], 12); });
one('rush', (g) => { eyes(g, 18); F.line(g, [[120, 176], [188, 152]], 10); F.line(g, [[392, 176], [324, 152]], 10); g.beginPath(); for (let i = 0; i <= 6; i++) g.lineTo(214 + i * 14, 318 + (i % 2 ? -8 : 8)); g.lineWidth = 9; g.strokeStyle = INK; g.stroke(); g.fillStyle = '#7cc8f4'; g.beginPath(); g.moveTo(424, 150); g.quadraticCurveTo(450, 196, 424, 204); g.quadraticCurveTo(398, 196, 424, 150); g.fill(); });
one('panic', (g) => { for (const [x, y] of [EL, ER]) { F.circle(g, x, y, 36, '#fff'); g.beginPath(); g.arc(x, y, 36, 0, 7); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); F.circle(g, x, y, 9, INK); } g.beginPath(); g.ellipse(256, 326, 26, 32, 0, 0, 7); g.fillStyle = INK; g.fill(); });
one('warm', (g) => { cheek(g); for (const [x, y] of [EL, ER]) arc(g, x, y + 8, 26, -32, 10); arc(g, 256, 306, 24, 26, 9); });
one('blow', (g) => { cheek(g); for (const [x, y] of [EL, ER]) arc(g, x, y, 26, 18, 10); g.beginPath(); g.ellipse(256, 314, 12, 14, 0, 0, 7); g.fillStyle = INK; g.fill(); });
one('sing', (g) => { for (const [x, y] of [EL, ER]) arc(g, x, y, 30, 20, 10); mouth(g, 26, 34); });
one('cool', (g) => { eyes(g, 15); F.line(g, [[124, 178], [190, 178]], 10); F.line(g, [[388, 178], [322, 178]], 10); g.beginPath(); g.moveTo(232, 312); g.quadraticCurveTo(262, 326, 288, 304); g.lineWidth = 8; g.strokeStyle = INK; g.stroke(); });
one('blank', (g) => { eyes(g, 12); g.beginPath(); g.ellipse(256, 316, 9, 9, 0, 0, 7); g.fillStyle = INK; g.fill(); });
one('scoop', (g) => { [EL, ER].forEach(([x, y]) => { F.circle(g, x, y, 27, INK); F.circle(g, x - 8, y - 9, 10, '#fff'); F.circle(g, x + 9, y + 9, 5, '#fff'); }); mouth(g, 30, 30); });
one('doze', (g) => { for (const [x, y] of [EL, ER]) arc(g, x, y + 6, 32, 16, 10); g.beginPath(); g.ellipse(256, 318, 15, 18, 0, 0, 7); g.fillStyle = INK; g.fill(); g.fillStyle = 'rgba(150,210,245,.95)'; g.beginPath(); g.ellipse(276, 340, 8, 18, 0, 0, 7); g.fill(); });
one('woozy', (g) => { for (const [x, y] of [EL, ER]) { g.beginPath(); g.arc(x, y + 2, 22, 0, PI); g.closePath(); g.fillStyle = INK; g.fill(); F.line(g, [[x - 32, y + 2], [x + 32, y + 2]], 9); } arc(g, 256, 314, 16, 8, 8); });
