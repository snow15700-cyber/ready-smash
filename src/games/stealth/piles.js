// 📦 광장 짐더미 7곳과 🏠 경비 초소 — 늘 서 있음, 모두에게 보임 (docs/dev/stealth-fishing.md 2장 '숨을 곳'). 광장을 지을 때 island/campus.js가 세움(걷기 막기 = coverSolids). 잠입 놀이에서는 시야도 막음(sight.js)
import * as THREE from 'three';
import { PLAZA } from '../../arena-plaza.js';
import { SEASON_WINTER } from '../../xmas/flag.js';
import { COVERS, POST } from './rules.js';

const { PI } = Math, mat = (color) => new THREE.MeshLambertMaterial({ color });
const put = (g, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.rotation.set(rx, ry, rz); g.add(q); return q; };

function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

/* 🏠 경비 초소 (광장에 늘 서 있음, 10편 도착지): 한 사람 들어가는 작은 나무 집. 앞 = −z(창구), 지붕 눈 · 등불 · '낚시 금지' 팻말 */
export function makePost() {
  const g = new THREE.Group(), wood = mat('#3c5573'), dark = mat('#26364e'), trim = mat('#efe3c8'), snow = mat(SEASON_WINTER ? '#f4f7fb' : '#26364e'), floor = mat('#6b5138'), glow = new THREE.MeshBasicMaterial({ color: '#ffdf9a' });
  put(g, new THREE.BoxGeometry(1.9, 0.14, 1.7), floor, 0, 0.07, 0); put(g, new THREE.BoxGeometry(1.6, 0.95, 1.4), wood, 0, 0.6, 0); put(g, new THREE.BoxGeometry(1.6, 0.18, 1.4), wood, 0, 2.06, 0);
  for (const x of [-0.74, 0.74]) for (const z of [-0.64, 0.64]) put(g, new THREE.BoxGeometry(0.13, 2.05, 0.13), trim, x, 1.12, z);
  put(g, new THREE.BoxGeometry(1.5, 0.95, 0.05), glow, 0, 1.52, 0.62); for (const x of [-0.72, 0.72]) put(g, new THREE.BoxGeometry(0.04, 0.9, 1.2), new THREE.MeshLambertMaterial({ color: '#bfe0ee', transparent: true, opacity: 0.35 }), x, 1.52, 0); // 안쪽 불빛 · 옆 유리
  put(g, new THREE.BoxGeometry(1.72, 0.07, 0.42), trim, 0, 1.1, -0.82); // 창구 선반
  const roof = put(g, new THREE.ConeGeometry(1.5, 0.62, 4), dark, 0, 2.46, 0, 0, PI / 4); roof.scale.z = 0.92; const cap = put(g, new THREE.ConeGeometry(1.36, 0.5, 4), snow, 0, 2.58, 0, 0, PI / 4); cap.scale.z = 0.92; put(g, new THREE.SphereGeometry(0.1, 14, 10), mat('#e8b84a'), 0, 2.88, 0);
  put(g, new THREE.CylinderGeometry(0.07, 0.09, 0.2, 10), glow, 0.98, 1.72, -0.74); put(g, new THREE.ConeGeometry(0.13, 0.1, 10), dark, 0.98, 1.87, -0.74); put(g, new THREE.BoxGeometry(0.3, 0.03, 0.03), dark, 0.86, 1.94, -0.72);
  const sign = (w, h, text, size) => new THREE.MeshLambertMaterial({ map: canvasTex(w, h, (k) => { k.fillStyle = '#efe3c8'; k.fillRect(0, 0, w, h); k.strokeStyle = '#a3302c'; k.lineWidth = 8; k.strokeRect(6, 6, w - 12, h - 12); k.fillStyle = '#a3302c'; k.font = `800 ${size}px 'Pretendard Variable', Pretendard, sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(text, w / 2, h / 2 + 3); }) });
  put(g, new THREE.PlaneGeometry(1.1, 0.27), sign(440, 108, '낚시 금지', 62), 0, 0.64, -0.712, 0, PI); return g;
}

/* 📦 짐더미 (높이 약 1.25m, 반지름 0.75m). 모양 0 = 나무통 · 1 = 궤짝 */
export const PILE = { r: 0.75, h: 1.35, pile: true };
export const coverSolids = [...COVERS.map(([x, z]) => ({ x, z, ...PILE })), { x: POST.at[0], z: POST.at[1], r: 1.05, h: 2.9, pile: true }];
export function makePiles() {
  const root = new THREE.Group(), wood = mat('#a8713f'), wood2 = mat('#8f5c33'), band = mat('#4b4f58'), crate = mat('#c2935a'), slat = mat('#9c703f'), net = mat('#4f7f78'), snow = mat('#f4f7fb');
  const barrel = (g, x, z, y = 0, s = 1) => { const b = new THREE.Group(); b.position.set(x, y, z); b.scale.setScalar(s); g.add(b); const P = [[0.27, 0], [0.325, 0.2], [0.34, 0.42], [0.325, 0.64], [0.27, 0.84]].map(([r, h]) => new THREE.Vector2(r, h)); put(b, new THREE.LatheGeometry(P, 18), wood, 0, 0, 0); put(b, new THREE.CylinderGeometry(0.265, 0.265, 0.02, 18), wood2, 0, 0.83, 0); for (const [h, r] of [[0.15, 0.322], [0.69, 0.322]]) put(b, new THREE.CylinderGeometry(r, r, 0.05, 18, 1, true), band, 0, h, 0); return b; };
  const box = (g, x, z, y, w, h, d, ry = 0) => { const b = new THREE.Group(); b.position.set(x, y, z); b.rotation.y = ry; g.add(b); put(b, new THREE.BoxGeometry(w, h, d), crate, 0, h / 2, 0); for (const s of [-1, 1]) { for (const u of [0.08, h - 0.08]) put(b, new THREE.BoxGeometry(w + 0.03, 0.09, 0.03), slat, 0, u, (s * (d + 0.01)) / 2); for (const u of [-1, 1]) put(b, new THREE.BoxGeometry(0.09, h, 0.035), slat, u * (w / 2 - 0.045), h / 2, (s * (d + 0.015)) / 2); } return b; };
  for (const [x, z, kind, yaw] of COVERS) {
    const g = new THREE.Group(); g.position.set(x, PLAZA.heightAt(x, z) - 0.02, z); g.rotation.y = yaw; root.add(g);
    if (kind === 0) { barrel(g, -0.36, 0.12); barrel(g, 0.34, 0.2); barrel(g, 0, -0.38); barrel(g, 0, 0.02, 0.84, 0.66); put(g, new THREE.TorusGeometry(0.2, 0.05, 8, 20), net, 0.34, 0.88, 0.2, PI / 2); }
    else { box(g, -0.3, 0, 0, 0.66, 0.66, 0.8, 0.06); box(g, 0.38, -0.08, 0, 0.62, 0.56, 0.72, -0.1); box(g, -0.08, -0.02, 0.66, 0.72, 0.56, 0.6, 0.28); if (SEASON_WINTER) put(g, new THREE.BoxGeometry(0.56, 0.05, 0.44), snow, -0.08, 1.235, -0.02, 0, 0.28); }
  }
  const hut = makePost(), [x, z] = POST.at; hut.name = 'guard-post'; hut.position.set(x, PLAZA.heightAt(x, z), z); hut.rotation.y = POST.yaw; root.add(hut);
  root.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return root;
}
