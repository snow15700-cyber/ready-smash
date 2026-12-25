// 🧭 숨은 단골들 0단계 시안의 작은 배경 (진짜 광장·마을 자리는 1단계부터). 사람 = 가운데(0,0), 카메라는 +z쪽
import * as THREE from 'three';
import { TOON, canvasTex } from '../../outfits.js';
import { makeCat } from '../cats/models.js';
import { createClub } from '../village/club.js';
import { LIST, beatAt } from '../village/clubDance.js';
import { LAKE_Y } from '../village/map.js';

const { sin, cos, PI, random } = Math, C = new Map();
const mt = (c) => { if (!C.has(c)) C.set(c, new THREE.MeshToonMaterial({ color: c, gradientMap: TOON })); return C.get(c); };
const put = (g, geo, c, x = 0, y = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(geo, c.isMaterial ? c : mt(c)); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; g.add(m); return m; };
const box = (g, w, h, d, c, x, y, z, ry) => put(g, new THREE.BoxGeometry(w, h, d), c, x, y, z, ry), cyl = (g, a, b, h, c, x, y, z, n = 16) => put(g, new THREE.CylinderGeometry(a, b, h, n), c, x, y, z), ball = (g, r, c, x, y, z, n = 18) => put(g, new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)), c, x, y, z);
const floor = (g, c, r = 60) => { const m = put(g, new THREE.CircleGeometry(r, 48), c); m.rotation.x = -PI / 2; m.castShadow = false; return m; };
const seed = (n) => () => (n = (n * 16807) % 2147483647) / 2147483647;
function tree(g, x, z, s = 1, c = '#5fa04e') { cyl(g, 0.13 * s, 0.2 * s, 1.7 * s, '#7b5638', x, 0.85 * s, z, 9); for (const [a, b, d, r] of [[0, 2.35, 0, 0.95], [0.62, 1.95, 0.2, 0.66], [-0.6, 2.0, -0.1, 0.7], [0.1, 3.0, 0, 0.62]]) put(g, new THREE.IcosahedronGeometry(r * s, 1), c, x + a * s, b * s, z + d * s); }
function pine(g, x, z, s = 1, snow = true) { cyl(g, 0.12 * s, 0.16 * s, 0.6 * s, '#6b4a33', x, 0.3 * s, z, 8); for (let i = 0; i < 3; i++) { put(g, new THREE.ConeGeometry((1.05 - i * 0.26) * s, 1.1 * s, 9), '#3f7a68', x, (1.0 + i * 0.68) * s, z); if (snow) put(g, new THREE.ConeGeometry((0.78 - i * 0.2) * s, 0.62 * s, 9), '#f6faff', x, (1.27 + i * 0.68) * s, z); } }
function snowman(g, x, z, ry, s, scarf) {
  const o = new THREE.Group(); o.position.set(x, 0, z); o.rotation.y = ry; o.scale.setScalar(s); g.add(o); ball(o, 0.42, '#fbfdff', 0, 0.36, 0); ball(o, 0.31, '#fbfdff', 0, 0.9, 0); ball(o, 0.23, '#fbfdff', 0, 1.33, 0);
  const n = put(o, new THREE.ConeGeometry(0.035, 0.2, 9), '#ff8a2b', 0, 1.32, 0.3); n.rotation.x = PI / 2; for (const q of [-1, 1]) { ball(o, 0.03, '#2c2f38', q * 0.085, 1.4, 0.2, 9); const t = cyl(o, 0.014, 0.02, 0.5, '#7a5638', q * 0.5, 1.05, 0, 6); t.rotation.z = -q * 1.05; }
  for (const y of [0.78, 0.95]) ball(o, 0.032, '#2c2f38', 0, y, 0.3, 9); const s2 = put(o, new THREE.TorusGeometry(0.22, 0.065, 9, 24), scarf, 0, 1.13, 0); s2.rotation.x = PI / 2; box(o, 0.11, 0.3, 0.05, scarf, 0.12, 0.97, 0.28);
  cyl(o, 0.13, 0.19, 0.22, scarf, 0, 1.6, 0, 20);
}
const DAY = { bg: '#bfe2f7', fog: ['#d3eafa', 14, 60], hemi: ['#fffaf0', '#b9b7a0', 1.75], sun: ['#fff1dc', 1.8] }, SNOW = { bg: '#cfe4f5', fog: ['#dbe9f6', 14, 60], hemi: ['#f2f6ff', '#cdd8ec', 1.65], sun: ['#fff0d8', 1.6] }, NIGHT = { bg: '#243263', fog: ['#2c3c74', 14, 70], hemi: ['#94aef2', '#5b6aa8', 1.5], sun: ['#ffe3bd', 1.5] };

export const STAGE = {
  baker: { light: DAY, build(g) {
    floor(g, '#cfc6b8'); for (let i = 0; i < 26; i++) box(g, 0.02, 0.004, 60, '#bdb3a4', (i - 13) * 1.2, 0.003, 0).castShadow = false;
    const t = new THREE.Group(); t.position.set(1.95, 0, -1.0); t.rotation.y = 0.32; g.add(t); box(t, 1.525, 0.05, 2.74, '#2f6db5', 0, 0.76, 0); for (const x of [-0.75, 0, 0.75]) box(t, x ? 0.025 : 0.012, 0.004, 2.74, '#ffffff', x, 0.787, 0); for (const z of [-1.355, 1.355]) box(t, 1.525, 0.004, 0.025, '#fff', 0, 0.787, z); box(t, 1.8, 0.15, 0.02, '#e9eef3', 0, 0.86, 0); for (const x of [-0.6, 0.6]) for (const z of [-1, 1]) box(t, 0.06, 0.74, 0.06, '#3a4150', x, 0.37, z);
    const b = new THREE.Group(); b.position.set(-1.15, 0, -0.35); g.add(b); box(b, 0.95, 0.06, 0.55, '#a87447', 0, 0.62, 0); for (const x of [-0.42, 0.42]) for (const z of [-0.22, 0.22]) box(b, 0.05, 0.6, 0.05, '#8a5c36', x, 0.3, z); cyl(b, 0.27, 0.21, 0.16, '#c99a5e', 0.05, 0.73, 0); for (const [x, z, a] of [[-0.05, 0.02, 0.5], [0.12, -0.05, -0.3], [0.05, 0.08, 0.1]]) { const p = put(b, new THREE.CapsuleGeometry(0.048, 0.36, 5, 12), '#d8954a', x, 0.93, z); p.rotation.set(0.25, 0, a); } for (const x of [-0.33, -0.27]) ball(b, 0.075, '#c9823f', x, 0.7, 0.12 + x * 0.5).scale.y = 0.7;
    tree(g, -3.4, -4, 1.1); tree(g, 0.3, -6, 1.3, '#6bab57'); tree(g, 4.6, -5.4, 1.1);
  } },
  angler: { light: DAY, build(g) {
    const land = put(g, new THREE.CircleGeometry(9, 40), '#e8d3a2', 0, 0, -6.6); land.rotation.x = -PI / 2; const gr = put(g, new THREE.CircleGeometry(7.6, 40), '#8fbf6a', 0, 0.02, -7.6); gr.rotation.x = -PI / 2;
    const w = put(g, new THREE.CircleGeometry(70, 48), new THREE.MeshLambertMaterial({ color: '#3f9fd2' }), 0, -0.14, 0); w.rotation.x = -PI / 2; const r = seed(41);
    for (let i = 0; i < 11; i++) { const a = -1.3 + i * 0.26, q = 8.6 + r() * 0.4, m = put(g, new THREE.DodecahedronGeometry(0.3 + r() * 0.3), i % 2 ? '#8b9098' : '#a3a8ae', sin(a) * q, 0.02, -6.6 + cos(a) * q); if (Math.abs(m.position.x) < 1.6) m.visible = false; m.rotation.set(r(), r() * 3, r()); }
    cyl(g, 0.2, 0.16, 0.3, '#4f86c6', -0.85, 0.15, 0.35); cyl(g, 0.17, 0.17, 0.02, '#7cc4ea', -0.85, 0.27, 0.35); const f = put(g, new THREE.ConeGeometry(0.07, 0.14, 3), '#f08a5d', -0.83, 0.34, 0.33); f.rotation.z = 0.4; box(g, 0.5, 0.26, 0.34, '#d65a4a', -1.35, 0.13, -0.2, 0.4); box(g, 0.52, 0.05, 0.36, '#f4efe4', -1.35, 0.28, -0.2, 0.4);
    box(g, 5.2, 2.4, 2.6, '#c98f5f', 1.4, 1.2, -5.2); box(g, 5.6, 0.18, 3, '#8a5a3c', 1.4, 2.45, -5.2); for (const x of [-0.2, 1.4, 3]) { box(g, 0.8, 0.7, 0.06, '#f0dfc0', x, 1.45, -3.88); box(g, 0.66, 0.56, 0.08, '#8fc3dd', x, 1.45, -3.87); } tree(g, -3.2, -4.6, 1.2);
    return (t) => { w.position.y = -0.14 + sin(t * 1.1) * 0.02; };
  } },
  late: { light: DAY, build(g) {
    floor(g, '#7c828c'); for (let i = -3; i < 5; i++) box(g, 0.09, 0.005, 3, '#f0ede4', i * 1.9 + 0.7, 0.004, 1.6).castShadow = false;
    box(g, 12, 3.6, 0.4, '#d3d0c9', 0, 1.8, -0.5); box(g, 12, 0.5, 0.42, '#f3c545', 0, 0.55, -0.49); for (let i = -10; i < 11; i++) { const m = box(g, 0.16, 0.5, 0.43, '#3d4148', i * 0.6, 0.55, -0.488); m.scale.y = 0.998; } for (const x of [-2.2, 2.4]) box(g, 0.5, 3.6, 0.62, '#bcb8b0', x, 1.8, -0.45);
    const s = put(g, new THREE.PlaneGeometry(0.85, 0.85), new THREE.MeshLambertMaterial({ map: canvasTex(256, 256, (c, w) => { c.fillStyle = '#2f6db5'; c.beginPath(); c.roundRect(0, 0, w, w, 34); c.fill(); c.fillStyle = '#fff'; c.font = '800 190px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('P', w / 2, w / 2 + 12); }), transparent: true }), 1.15, 1.75, -0.28); s.castShadow = false;
    const mug = cyl(g, 0.045, 0.035, 0.11, '#f6f1e6', -0.42, 0.055, 0.16); cyl(g, 0.047, 0.047, 0.012, '#6b4a33', 0, 0, 0).position.copy(mug.position).setY(0.115);
  } },
  butler: { light: DAY, build(g) {
    floor(g, '#8fbf6a'); const p = put(g, new THREE.PlaneGeometry(2.2, 40), '#d9c39a', 3.6, 0.005, 0); p.rotation.set(-PI / 2, 0, 0.25); const r = seed(7);
    tree(g, -1.15, -0.9, 1.25, '#5a9a4c'); tree(g, 2.2, -3.2, 1.2); tree(g, -3.6, -3, 1.3, '#6bab57'); tree(g, 0.4, -5, 1.5, '#4f8f48'); tree(g, 5.4, -4.5, 1.2);
    for (let i = 0; i < 40; i++) { const x = (r() - 0.5) * 9, z = -r() * 5 + 1.2; put(g, new THREE.ConeGeometry(0.03, 0.14, 4), '#6fa552', x, 0.07, z); if (i % 4 === 0) ball(g, 0.035, ['#fff', '#ffd76a', '#f7a3b7'][i % 3], x + 0.08, 0.13, z, 8); }
    const L = [['mackerel', 0.72, 0.42, -0.6, 'sit'], ['tuxedo', -0.72, 0.5, 0.55, 'nod'], ['calico', 1.35, -0.1, -0.7, 'loaf']].map(([id, x, z, ry, pose], i) => { const c = makeCat(id); c.position.set(x, 0, z); c.rotation.y = ry; c.scale.setScalar(0.75); c.traverse((o) => { if (o.isMesh) o.castShadow = true; }); g.add(c); return [c, pose, i]; });
    for (const [x, z, c] of [[1.15, 0.62, '#e77c6a'], [-1.15, 0.55, '#6aa7e7']]) { cyl(g, 0.12, 0.14, 0.06, c, x, 0.03, z, 22); cyl(g, 0.1, 0.1, 0.02, '#a8703f', x, 0.055, z, 18); }
    return (t) => L.forEach(([c, pose, i]) => c.userData.anim(t + i * 1.7, pose));
  } },
  penguin: { light: SNOW, build(g) {
    floor(g, '#eaf2fb'); const ice = put(g, new THREE.CircleGeometry(16, 60), '#a9d5ee', 0, 0.004, 0); ice.rotation.x = -PI / 2; ice.castShadow = false;
    const h = new THREE.Group(); h.position.set(-2.6, -LAKE_Y, -9); g.add(h); const club = createClub(h), song = LIST[0]; for (const [x, z, s] of [[-10, -17, 1.4], [8.5, -18, 1.6], [11, -7, 1.2], [-11, -5, 1.3], [0.5, -20, 1.7]]) pine(g, x, z, s);
    return (t, dt, cam) => { const s = (t + 8) % song.len; club.tick(song, beatAt(song, s), { dt, t, night: 0.35, px: 1, heat: 1, near: [{ x: 2.6, z: 9, r: 1.05 }, { x: 2.6, z: 10.8, r: 1.4 }, { x: 2.6, z: 13, r: 1.6 }] }); };
  } },
  snowkid: { light: SNOW, build(g) {
    floor(g, '#f1f6fd'); snowman(g, -1.25, -0.45, 0.25, 0.68, '#4f9a6b'); snowman(g, 1.3, -0.6, -0.3, 0.76, '#4f78b8'); snowman(g, -2.6, -1.9, 0.4, 0.8, '#e0a23c'); snowman(g, 2.9, -2.2, -0.5, 0.7, '#c65a8a');
    for (const [x, z, s] of [[-4.6, -5, 1.2], [4.8, -5.4, 1.4], [0.2, -7, 1.6], [-1.9, -8, 1.3], [7.5, -4, 1.2]]) pine(g, x, z, s); const r = seed(3); for (let i = 0; i < 12; i++) ball(g, 0.2 + r() * 0.3, '#fbfdff', (r() - 0.5) * 11, -0.08, -1.6 - r() * 4).scale.y = 0.55; ball(g, 0.16, '#ffffff', 0.75, 0.14, 0.4);
    const P = new Float32Array(260 * 3); for (let i = 0; i < 260; i++) P.set([(r() - 0.5) * 12, r() * 5, (r() - 0.7) * 9], i * 3); const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.add(new THREE.Points(pg, new THREE.PointsMaterial({ color: '#fff', size: 0.045, transparent: true, opacity: 0.9 })));
    return (t, dt) => { for (let i = 0; i < 260; i++) { P[i * 3 + 1] -= dt * 0.55; P[i * 3] += sin(t + i) * dt * 0.1; if (P[i * 3 + 1] < 0) P[i * 3 + 1] = 5; } pg.attributes.position.needsUpdate = true; };
  } },
  star: { light: NIGHT, build(g) {
    const r = seed(19), n = 700, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = (r() - 0.5) * 2.6, e = 0.02 + r() * 1.1; P.set([sin(a) * cos(e) * 52, sin(e) * 52, -cos(a) * cos(e) * 52], i * 3); } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(P, 3)); const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#fff3cf', size: 2.2, sizeAttenuation: false, fog: false, transparent: true })); g.add(pts);
    for (let i = 0; i < 16; i++) box(g, 0.436, 0.1, 5.4, i % 2 ? '#9a6d4a' : '#8d6240', (i - 7.5) * 0.44, -0.05, -0.2); for (const x of [-3.2, -1.6, 0, 1.6, 3.2]) { box(g, 0.1, 1.0, 0.1, '#6f4b33', x, 0.5, -2.7); box(g, 0.15, 0.06, 0.15, '#f1f5fd', x, 1.03, -2.7); } for (const y of [0.45, 0.9]) box(g, 6.6, 0.07, 0.07, '#7d5539', 0, y, -2.7);
    const t = new THREE.Group(); t.position.set(-1.05, 0, -0.55); t.rotation.y = 0.5; g.add(t); for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2, l = cyl(t, 0.022, 0.03, 1.05, '#c9a06a', sin(a) * 0.2, 0.5, cos(a) * 0.2, 8); l.rotation.set(-cos(a) * 0.4, 0, sin(a) * 0.4); } const tb = new THREE.Group(); tb.position.y = 1.05; tb.rotation.x = 0.95; t.add(tb); cyl(tb, 0.075, 0.06, 0.8, '#4f5a94', 0, 0.12, 0, 20); cyl(tb, 0.09, 0.09, 0.1, '#f0b93a', 0, 0.5, 0, 20); cyl(tb, 0.035, 0.03, 0.14, '#f0b93a', 0, -0.33, 0, 12);
    const glow = new THREE.MeshBasicMaterial({ color: '#ffdf9a' }); box(g, 0.26, 0.05, 0.26, '#3d3550', 1.0, 0.03, -0.1); put(g, new THREE.BoxGeometry(0.18, 0.24, 0.18), glow, 1.0, 0.17, -0.1).castShadow = false; put(g, new THREE.ConeGeometry(0.19, 0.13, 4), '#3d3550', 1.0, 0.35, -0.1, PI / 4); const L = new THREE.PointLight('#ffc877', 5, 6, 1.6); L.position.set(0.9, 0.7, 0.6); g.add(L);
    const st = []; for (const [x, z] of [[-0.55, 0.65], [0.55, 0.75], [1.5, 0.4]]) { const o = put(g, new THREE.OctahedronGeometry(0.075), glow, x, 0.12, z); o.castShadow = false; st.push(o); } for (const [x, z, s] of [[-6, -7, 1.3], [6.5, -8, 1.5]]) pine(g, x, z, s);
    return (t2) => { st.forEach((o, i) => { o.rotation.y = t2 * 1.5 + i; o.position.y = 0.13 + sin(t2 * 2 + i * 2) * 0.03; }); pts.material.opacity = 0.85 + sin(t2 * 2) * 0.1; };
  } },
  all: { light: DAY, build(g) { floor(g, '#d8d0c3'); for (let i = 0; i < 40; i++) box(g, 0.02, 0.004, 80, '#c8bfb0', (i - 20) * 1.2, 0.003, 0).castShadow = false; for (const [x, z, s] of [[-11, -15, 1.2], [-5.5, -18, 1.4], [0.5, -16, 1.2], [6, -19, 1.5], [12, -15, 1.2]]) tree(g, x, z, s); } },
};
