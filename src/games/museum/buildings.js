// 🏛️ 역사관 겉모습 3안 (docs/dev/museum.md 3장) — 시안. 그룹 +z = 앞(문), 바닥 8 × 6m, 단위 m
import * as THREE from 'three';
import { std } from '../../arena-kit.js';
import { box, cyl, sphere, signTex, signPlate, winGlass, litM, MAT, flat } from '../../campusShops.js';
import { canvasTex } from '../../util.js';
import { makeCar } from '../../arena-cars.js';
import { makeCharacter } from '../../scene.js';

export const FOOT = { w: 8, d: 6 }; // 바닥 크기 (자리 재기와 같이 씀)
const CREAM = 0xf3e6cf, STONE = 0xd8cfbf, NAVY = 0x2f3f63, RED = 0xd8433b, BLUE = 0x2a5db0, BALL = 0xff8a3d, WOOD = 0xa8794a, WOODK = 0x6e4a2b;
const signBox = (g, text, w, h, x, y, z, { bg = '#2f3f63', cols = ['#fff3dc'], outline = '#1c2438', frame = std(WOODK) } = {}) => {
  box(g, w + 0.16, h + 0.16, 0.12, frame, x, y, z, 0.04);
  signPlate(g, signTex(text, cols, { w: 512, h: Math.round((512 * h) / w), bg, outline }), w, h, x, y, z + 0.065);
};
// 아홉 시를 가리키는 시계 판 (지름 r*2)
export function clockFace(g, r, x, y, z) {
  const rim = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.1, 10, 48), std(0xc99a4b, { metalness: 0.35, roughness: 0.4 })); rim.position.set(x, y, z + 0.04); rim.castShadow = true; g.add(rim);
  const face = new THREE.Mesh(new THREE.CircleGeometry(r, 48), new THREE.MeshLambertMaterial({ emissive: 0x6b5f48, map: canvasTex(512, 512, (c) => {
    c.fillStyle = '#fff8e6'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.fillStyle = '#2f3f63';
    for (let i = 0; i < 12; i++) { c.save(); c.rotate((i * Math.PI) / 6); const big = i % 3 === 0; c.fillRect(big ? -11 : -6, -222, big ? 22 : 12, big ? 52 : 30); c.restore(); }
  }) })); face.position.set(x, y, z + 0.02); g.add(face);
  const hand = (a, l, w, col, dz) => { const p = new THREE.Group(); p.position.set(x, y, z + dz); p.rotation.z = a; box(p, w, l, 0.04, std(col), 0, l / 2 - 0.05, 0); g.add(p); };
  hand(Math.PI / 2, r * 0.56, r * 0.13, RED, 0.07); hand(0, r * 0.8, r * 0.08, NAVY, 0.11); // 짧은 바늘 9 · 긴 바늘 12
  cyl(g, r * 0.1, r * 0.1, 0.08, std(NAVY), x, y, z + 0.14, 16).rotation.x = Math.PI / 2;
}
// 두 짝 나무 문 + 문틀 (y0 = 문턱 높이)
function door(g, x, y0, z, w = 1.7, h = 2.3, col = RED) {
  box(g, w + 0.36, h + 0.2, 0.2, std(CREAM), x, y0 + h / 2 + 0.1, z, 0.04);
  for (const s of [-1, 1]) {
    box(g, w / 2 - 0.03, h, 0.1, std(col), x + (s * w) / 4, y0 + h / 2, z + 0.1, 0.03);
    box(g, w / 2 - 0.34, h * 0.42, 0.04, winGlass(), x + (s * w) / 4, y0 + h * 0.68, z + 0.15);
    sphere(g, 0.06, MAT.gold, x + s * 0.12, y0 + h * 0.44, z + 0.2, 10);
  }
}
const steps = (g, w, z, n = 2) => { for (let i = 0; i < n; i++) box(g, w - i * 0.3, 0.14, 0.4, std(STONE), 0, 0.07 + i * 0.14, z - i * 0.36, 0.03); };
const car = (k) => { const c = makeCar('roadster', 0xd97706), o = c.group || c; o.scale.multiplyScalar(k); return o; };
const peg = () => { const c = makeCharacter('#e0333c'); return c.group; };

// ① 아홉 시 시계관: 09시에 멈춘 큰 시계탑 + 낮은 박물관
export function clockHall() {
  const g = new THREE.Group(), cream = std(CREAM), stone = std(STONE), roof = flat(NAVY), brass = std(0xc99a4b, { metalness: 0.35, roughness: 0.4 });
  box(g, 8, 0.28, 5.4, stone, 0, 0.14, -0.3, 0.05); steps(g, 3, 2.72);
  box(g, 7.4, 2.7, 4.4, cream, 0, 1.63, -0.5, 0.08); box(g, 7.7, 0.22, 4.7, stone, 0, 3.06, -0.5, 0.05);
  const hip = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 1, 1, 4, 1), roof); hip.rotation.y = Math.PI / 4; hip.castShadow = true;
  const wrap = new THREE.Group(); wrap.scale.set(5.7, 1.15, 3.55); wrap.position.set(0, 3.74, -0.5); wrap.add(hip); g.add(wrap); // 네모 뿔대 지붕
  box(g, 2.6, 5.2, 2.5, cream, 0, 2.88, 0.85, 0.08); // 시계탑
  for (const s of [-1, 1]) { box(g, 0.24, 5.2, 0.24, stone, s * 1.24, 2.88, 2.04, 0.04); }
  box(g, 3.0, 0.24, 2.9, stone, 0, 5.56, 0.85, 0.05);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(2.05, 1.5, 4), roof); cap.rotation.y = Math.PI / 4; cap.position.set(0, 6.42, 0.85); cap.castShadow = true; g.add(cap);
  cyl(g, 0.04, 0.05, 0.7, brass, 0, 7.4, 0.85, 8); sphere(g, 0.17, std(BALL), 0, 7.8, 0.85); // 꼭대기 탁구공
  clockFace(g, 0.98, 0, 4.42, 2.12); door(g, 0, 0.28, 2.12);
  signBox(g, '역사관', 1.9, 0.46, 0, 3.05, 2.17);
  for (const s of [-1, 1]) for (const x of [1.95, 3.0]) { // 긴 창
    box(g, 0.74, 1.75, 0.08, stone, s * x, 1.75, 1.71, 0.03); box(g, 0.56, 1.55, 0.06, winGlass(), s * x, 1.75, 1.75);
    box(g, 0.05, 1.55, 0.08, cream, s * x, 1.75, 1.77); box(g, 0.56, 0.05, 0.08, cream, s * x, 1.95, 1.77); box(g, 0.86, 0.1, 0.2, stone, s * x, 0.86, 1.78);
  }
  return g;
}

// ② 쌓인 시간: 아래층부터 09시 → 탁구 → 겨울 마을 집, 층마다 그 시절 모습
export function stackHouse() {
  const g = new THREE.Group(), asphalt = std(0x424b63), white = std(0xf7f4ee), blue = std(BLUE), wood = std(WOOD);
  box(g, 8, 0.2, 5.8, std(STONE), 0, 0.1, 0, 0.05);
  // 1층: 출근길 (아스팔트 + 차선 띠 + 차가 튀어나온 차고)
  box(g, 7.4, 2.7, 4.2, asphalt, 0, 1.55, -0.6, 0.08);
  for (let i = 0; i < 6; i++) box(g, 0.75, 0.13, 0.04, std(0xffd23f), -3.05 + i * 1.22, 2.66, 1.53);
  box(g, 3.1, 1.85, 0.06, litM(0xffe2a8, 0.55), -1.75, 1.15, 1.51); // 불 켜진 차고 안
  for (const s of [-1, 1]) box(g, 0.16, 2.0, 0.3, white, -1.75 + s * 1.63, 1.2, 1.6, 0.03); box(g, 3.42, 0.16, 0.3, white, -1.75, 2.17, 1.6, 0.03);
  const c = car(0.68); c.position.set(-1.75, 0.2, 1.75); c.rotation.y = Math.PI; g.add(c); box(g, 2.8, 0.03, 1.3, asphalt, -1.75, 0.215, 2.2);
  door(g, 2.05, 0.2, 1.52, 1.5, 2.1, BALL);
  // 2층: 탁구대 (파란 판 + 흰 선 + 네트), 살짝 비껴 얹음
  const f2 = new THREE.Group(); f2.position.set(0.25, 2.95, -0.6); f2.rotation.y = -0.09; g.add(f2);
  box(f2, 7.0, 0.22, 4.4, white, 0, 0.09, 0, 0.04); box(f2, 6.5, 1.85, 3.8, blue, 0, 1.1, 0, 0.06);
  for (const y of [0.32, 1.9]) box(f2, 6.54, 0.09, 3.84, white, 0, y, 0);
  box(f2, 0.09, 1.6, 0.03, white, 0, 1.1, 1.92);
  for (const x of [-2.1, 2.1]) { box(f2, 1.5, 0.95, 0.06, white, x, 1.12, 1.9, 0.03); box(f2, 1.32, 0.77, 0.06, winGlass(), x, 1.12, 1.93); }
  const pad = new THREE.Group(); pad.position.set(3.2, 1.15, 2.15); pad.rotation.z = -0.35; f2.add(pad); // 큰 탁구채
  cyl(pad, 0.72, 0.72, 0.13, std(RED), 0, 0.3, 0, 32).rotation.x = Math.PI / 2; cyl(pad, 0.76, 0.76, 0.07, wood, 0, 0.3, -0.04, 32).rotation.x = Math.PI / 2; box(pad, 0.24, 0.8, 0.15, wood, 0, -0.68, 0, 0.05);
  // 3층: 겨울 마을 오두막 (눈 덮인 박공지붕)
  const f3 = new THREE.Group(); f3.position.set(-0.45, 4.98, -0.6); f3.rotation.y = 0.12; g.add(f3);
  box(f3, 4.4, 1.5, 3.1, std(0xc48a55), 0, 0.75, 0, 0.05); for (const y of [0.4, 0.8, 1.2]) box(f3, 4.44, 0.04, 3.14, std(WOODK), 0, y, 0);
  const gable = new THREE.Shape([[-1.55, 0], [1.55, 0], [0, 1.25]].map(([x, y]) => new THREE.Vector2(x, y)));
  const gm = new THREE.Mesh(new THREE.ExtrudeGeometry(gable, { depth: 4.36, bevelEnabled: false }), std(0xb57c49)); gm.rotation.y = Math.PI / 2; gm.position.set(-2.18, 1.5, 0); gm.castShadow = true; f3.add(gm);
  for (const s of [-1, 1]) { const r = box(f3, 5.0, 0.24, 2.25, std(0xf4f8fb), 0, 2.16, s * 0.86, 0.1); r.rotation.x = s * 0.68; }
  box(f3, 1.5, 0.9, 0.06, std(WOODK), 0, 0.8, 1.56); box(f3, 1.32, 0.74, 0.06, litM(0xffcf7a, 0.7, 1.4), 0, 0.8, 1.59); box(f3, 0.06, 0.74, 0.08, std(WOODK), 0, 0.8, 1.61);
  box(f3, 0.5, 1.2, 0.5, std(0x9a5a48), 1.4, 2.6, -0.5); box(f3, 0.6, 0.14, 0.6, std(0xf4f8fb), 1.4, 3.24, -0.5, 0.04);
  signBox(g, '역사관', 1.8, 0.48, 2.05, 2.62, 1.68, { bg: '#fff3dc', cols: ['#d8433b', '#2a5db0', '#e8701f'], outline: '#fff3dc' });
  return g;
}

// ③ 유리 보관함: 큰 유리 진열장 안에 첫 차·첫 선수·첫 탁구대가 보임
export function glassCase() {
  const g = new THREE.Group(), wood = std(WOOD), dk = std(WOODK), cream = std(CREAM);
  box(g, 8, 0.36, 5.6, std(STONE), 0, 0.18, -0.2, 0.06); steps(g, 2.2, 2.75, 2); g.children.slice(-2).forEach((s) => { s.position.x = 2.7; });
  box(g, 7.6, 0.1, 5.2, wood, 0, 0.41, -0.2);
  const H = 3.2, X = 3.7, Z0 = -2.7, Z1 = 2.3;
  for (const x of [-X, 1.55, X]) for (const z of [Z0, Z1]) box(g, 0.2, H, 0.2, dk, x, 0.46 + H / 2, z, 0.04);
  box(g, 7.4, H, 0.1, cream, 0, 0.46 + H / 2, Z0); // 뒷벽만 막음
  box(g, 5.1, H, 0.04, MAT.glass, -1.07, 0.46 + H / 2, Z1).castShadow = false;
  for (const x of [-X, X]) box(g, 0.04, H, 4.8, MAT.glass, x, 0.46 + H / 2, -0.2).castShadow = false;
  box(g, 1.95, H, 0.12, std(NAVY), 2.62, 0.46 + H / 2, Z1); door(g, 2.62, 0.46, Z1 + 0.06, 1.4, 2.15, RED);
  box(g, 8.2, 0.34, 5.8, dk, 0, 0.46 + H + 0.17, -0.2, 0.08); box(g, 7.7, 0.12, 5.3, std(NAVY), 0, 0.46 + H + 0.4, -0.2, 0.04);
  for (const x of [-2.5, 0]) box(g, 1.7, 0.05, 0.16, litM(0xfff0c8, 0.9, 1.8), x, 0.46 + H - 0.04, 0.4); // 안쪽 조명
  // 진열품: 첫 차 · 첫 선수와 탁구대
  cyl(g, 1.35, 1.45, 0.22, cream, -2.2, 0.57, 0.1, 40); const c = car(0.56); c.position.set(-2.2, 0.68, 0.1); c.rotation.y = Math.PI + 0.6; g.add(c);
  box(g, 1.7, 0.09, 1.0, std(BLUE), 0.45, 1.25, -0.2); box(g, 0.03, 0.17, 1.1, std(0xf7f4ee), 0.45, 1.37, -0.2); box(g, 1.72, 0.02, 0.04, std(0xf7f4ee), 0.45, 1.305, -0.2);
  for (const x of [-0.65, 0.65]) for (const z of [-0.35, 0.35]) box(g, 0.07, 0.78, 0.07, dk, 0.45 + x, 0.85, z - 0.2);
  const p = peg(); p.position.set(-0.75, 0.46, -0.2); p.rotation.y = Math.PI / 2; g.add(p);
  // 지붕 위: 큰 '09:00' 넘김 시계
  box(g, 3.5, 1.35, 0.55, std(0x2b2a33), -1.1, 5.0, 1.2, 0.1); [...'09:00'].forEach((ch, i) => {
    const w = ch === ':' ? 0.3 : 0.68, x = -1.1 + [-1.24, -0.5, 0, 0.5, 1.24][i];
    if (ch !== ':') box(g, w, 1.05, 0.06, std(CREAM), x, 5.0, 1.49, 0.04);
    signPlate(g, canvasTex(128, 192, (q) => { q.fillStyle = ch === ':' ? '#ffd48a' : '#2f3f63'; q.font = '150px Jua, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(ch, 64, 100); }), 0.68, 1.02, x, 5.0, 1.525);
    if (ch !== ':') box(g, w, 0.025, 0.02, std(0x8d8474), x, 5.0, 1.535);
  });
  signBox(g, '역사관', 1.5, 0.42, 2.62, 3.02, Z1 + 0.16);
  return g;
}
export const STYLES = {
  A: { name: '아홉 시 시계관', note: '09시에 멈춘 시계탑. 멀리서도 역사관인 줄 바로 알아봐요.', make: clockHall },
  B: { name: '쌓인 시간', note: '1층 출근길, 2층 탁구대, 3층 겨울 오두막. 건물이 그대로 연표예요.', make: stackHouse },
  C: { name: '유리 보관함', note: '첫 차와 첫 선수가 밖에서도 보이는 큰 진열장이에요.', make: glassCase },
};
