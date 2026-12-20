// 🏘️ 언덕 마을 층별 이웃 집 겉모습 (home.md 8단계 언덕 마을 2단계, 12/20 사용자: 층별 집 모양부터)
// 맨 위 = 유리 현대 저택(그림 V-5) · 맨 아래 = 좁고 높은 골목집 줄(그림 V-4·V-7). 가운데 층은 부동산 투룸 그대로.
// 겉모습만(안은 없음) · 창은 불투명 그림 판(wins → finishVillage에서 한 덩어리) · 좌표: 앞 = +z, 원점 = 바닥 가운데
import * as THREE from 'three';
import { toon, rbox, bush } from './homeBuild.js';
import { makeCar } from '../../arena-cars.js';
import { seeded } from './homeVillage.js';

const UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
// 창 그림 판 하나 (house = 이 집 그룹, col = 창 그림 칸: 0~3 커튼 창 · 4~7 통유리)
export function winQuad(wins, house, w, h, x, y, z, ry, col) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), ONE);
  wins.push({ geo: new THREE.PlaneGeometry(w, h), m, col, house });
}
function parkedCar(model, color) {
  const c = makeCar(model, color), off = [];
  c.traverse((o) => { if (o.isSprite || (o.isMesh && o.material?.transparent && o.geometry?.type === 'PlaneGeometry')) off.push(o); });
  for (const o of off) o.removeFromParent();
  return c;
}

/* ── 맨 위: 유리 현대 저택 (흰 콘크리트 상자 2~3단 · 앞면 통유리 · 나무 판벽 · 돌 벽 · 유리 난간 · 옆 차고 + 빨간 스포츠카) */
export function modernMansion(wins, seed) {
  const r = seeded(seed * 7 + 1);
  const g = new THREE.Group();
  const conc = toon(0xf1eee8), conc2 = toon(0xdcd8cf), wood = toon(0xa86f45), stone = toon(0xb9ae98), frame = toon(0x3a3f47), rail = toon(0xcfe6ee), dark = toon(0x2f3338);
  const w = 13 + r() * 3, d = 10 + r() * 1.5, h1 = 3.4, h2 = 3.2, side = r() < 0.5 ? 1 : -1;
  const pane = () => 4 + ((r() * 4) | 0) % 3; // 통유리 칸 4·5·6 (7 = 꺼진 창은 밤에만 가끔)
  const glassRow = (x0, x1, y0, hh, z, n) => {
    const pw = (x1 - x0) / n;
    for (let i = 0; i < n; i++) winQuad(wins, g, pw - 0.08, hh, x0 + pw * (i + 0.5), y0 + hh / 2, z, 0, r() < 0.07 ? 7 : pane());
    for (let i = 0; i <= n; i++) rbox(g, 0.09, hh, 0.12, frame, x0 + pw * i, y0 + hh / 2, z + 0.02, 0.005);
    rbox(g, x1 - x0, 0.1, 0.14, frame, (x0 + x1) / 2, y0 + hh, z + 0.02, 0.005);
  };
  // 1층: 상자 + 앞 통유리(나무 판벽 한 칸 빼고) + 옆 창
  rbox(g, w, h1, d, conc, 0, h1 / 2, 0, 0.04);
  const woodW = w * 0.24, wx = -side * (w / 2 - woodW / 2);
  rbox(g, woodW, h1 - 0.2, 0.16, wood, wx, h1 / 2, d / 2 + 0.06, 0.01);
  for (let i = 0; i < 9; i++) rbox(g, 0.04, h1 - 0.2, 0.05, toon(0x8a5a36), wx - woodW / 2 + (woodW * (i + 0.5)) / 9, h1 / 2, d / 2 + 0.16, 0);
  const gx0 = side > 0 ? -w / 2 + woodW + 0.2 : -w / 2 + 0.3, gx1 = side > 0 ? w / 2 - 0.3 : w / 2 - woodW - 0.2;
  glassRow(gx0, gx1, 0.15, h1 - 0.45, d / 2 + 0.03, 4);
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) winQuad(wins, g, 1.6, 2.2, sx * (w / 2 + 0.03), 1.6, -d / 4 + i * (d / 2) * 0.8, sx * Math.PI / 2, pane());
  // 돌 기둥 벽 (모서리)
  rbox(g, 1.1, h1 + h2 + 0.6, 1.4, stone, side * (w / 2 - 0.4), (h1 + h2 + 0.6) / 2, d / 2 - 1.4, 0.03);
  // 1층 지붕 판 (처마 넓게)
  rbox(g, w + 1.4, 0.32, d + 1.4, conc2, 0, h1 + 0.16, 0.2, 0.03);
  // 2층: 조금 작게 · 뒤로 물러 앞 테라스 + 유리 난간
  const w2 = w * (0.66 + r() * 0.12), d2 = d * 0.78, x2 = side * (w - w2) * 0.32, z2 = -(d - d2) / 2 + 0.2, y2 = h1 + 0.32;
  rbox(g, w2, h2, d2, conc, x2, y2 + h2 / 2, z2, 0.04);
  glassRow(x2 - w2 / 2 + 0.25, x2 + w2 / 2 - 0.25, y2 + 0.1, h2 - 0.4, z2 + d2 / 2 + 0.03, 4);
  for (let x = -w / 2 - 0.5; x < w / 2 + 0.4; x += 0.9) rbox(g, 0.05, 1.0, 0.05, frame, x, y2 + 0.5, d / 2 + 0.75, 0);
  rbox(g, w + 1.2, 0.9, 0.05, rail, 0, y2 + 0.5, d / 2 + 0.78, 0);
  rbox(g, w + 1.2, 0.06, 0.08, frame, 0, y2 + 1.02, d / 2 + 0.78, 0);
  rbox(g, w2 + 1.2, 0.3, d2 + 1.2, conc2, x2, y2 + h2 + 0.15, z2 + 0.2, 0.03);
  // 3층 작은 상자 (가끔)
  if (r() < 0.55) {
    const w3 = w2 * 0.45, y3 = y2 + h2 + 0.3, x3 = x2 - side * w2 * 0.2;
    rbox(g, w3, 2.8, d2 * 0.7, conc, x3, y3 + 1.4, z2 - 0.4, 0.04);
    glassRow(x3 - w3 / 2 + 0.2, x3 + w3 / 2 - 0.2, y3 + 0.1, 2.4, z2 - 0.4 + d2 * 0.35 + 0.03, 2);
    rbox(g, w3 + 0.8, 0.26, d2 * 0.7 + 0.8, conc2, x3, y3 + 2.93, z2 - 0.2, 0.03);
  } else rbox(g, 2.2, 0.9, 1.6, toon(0x9aa0a6), x2 - side * 1.5, y2 + h2 + 0.75, z2 - 1, 0.02); // 옥상 실외기
  // 옆 차고 (안쪽 불빛) + 빨간 스포츠카
  const GW = 6.4, GD = 7, gx = side * (w / 2 + GW / 2);
  rbox(g, GW, 3, GD, conc, gx, 1.5, d / 2 - GD / 2, 0.03);
  rbox(g, GW + 0.8, 0.26, GD + 0.8, conc2, gx, 3.12, d / 2 - GD / 2 + 0.2, 0.03);
  rbox(g, GW - 0.8, 2.4, 0.1, dark, gx, 1.2, d / 2 + 0.01, 0);
  rbox(g, GW - 1.0, 0.08, 0.06, toon(0xffe7a8), gx, 2.3, d / 2 + 0.07, 0);
  const car = parkedCar('roadster', [0xc81e2a, 0xf2f2f2, 0x222222][(r() * 3) | 0]);
  car.position.set(gx, 0, d / 2 + 2.6); g.add(car);
  rbox(g, GW, 0.04, 6, toon(0xd5d1c8), gx, 0.01, d / 2 + 2.8, 0.01); // 차 앞 바닥
  g.traverse((m) => { if (m.isMesh) m.castShadow = true; });
  const box = new THREE.Box3().setFromObject(g);
  return { g, box };
}

/* ── 맨 아래: 좁고 높은 골목집 한 채 (w = 폭) — 2~3층 · 회반죽 색 · 기와/녹슨 양철 지붕 · 덧창 · 발코니 · 차양 · 화분 */
const STUCCO = [0xe3c07a, 0xd99a8a, 0xeadcc0, 0xf0d890, 0xb9c4a0, 0xa9bccb, 0xe8b48a, 0xd8cfc0];
const ROOF = [0xb5563a, 0xc0683f, 0xa4503a, 0x9c6b4e, 0x8f9396];
const SHUT = [0x5f8f7a, 0x6f8fb0, 0x8a6a4a, 0x4f7a6a];
export const ROW_D = 7.5;
export function rowHouse(wins, seed, w) {
  const r = seeded(seed * 13 + 7);
  const g = new THREE.Group();
  const n = r() < 0.45 ? 3 : 2, fh = 2.9, H = n * fh + 0.3 + r() * 0.4, D = ROW_D;
  const wall = toon(STUCCO[(r() * STUCCO.length) | 0]), trim = toon(0xf3ece0), shut = toon(SHUT[(r() * SHUT.length) | 0]);
  const slat = toon(0x33403a);
  const roofM = toon(ROOF[(r() * ROOF.length) | 0], { flatShading: true });
  rbox(g, w, H, D, wall, 0, H / 2, 0, 0.03);
  rbox(g, w + 0.02, 0.6, D + 0.02, toon(0xa59a88), 0, 0.3, 0, 0.02); // 아래 돌 띠
  // 박공 지붕 (용마루 = 길과 나란히)
  const sh = new THREE.Shape(); sh.moveTo(-D / 2 - 0.35, 0); sh.lineTo(D / 2 + 0.35, 0); sh.lineTo(0, 1.5 + r() * 0.4); sh.lineTo(-D / 2 - 0.35, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: w + 0.24, bevelEnabled: false });
  const roof = new THREE.Mesh(rg, roofM); roof.rotation.y = Math.PI / 2; roof.position.set(-w / 2 - 0.12, H, 0); g.add(roof);
  if (r() < 0.6) rbox(g, 0.5, 1.2, 0.5, toon(0xb8a48a), (r() - 0.5) * w * 0.6, H + 1.0, -D * 0.2, 0.02); // 굴뚝
  // 1층: 문 + 창 하나 (또는 가게 차양)
  const fz = D / 2, doorX = (r() < 0.5 ? -1 : 1) * (w / 2 - 0.9);
  rbox(g, 1.24, 2.34, 0.08, trim, doorX, 1.17, fz + 0.03, 0.01);
  rbox(g, 1.0, 2.15, 0.1, toon([0x7a4a2a, 0x4f6f8f, 0x6a8a5a][(r() * 3) | 0]), doorX, 1.08, fz + 0.06, 0.01);
  rbox(g, 1.6, 0.25, 0.9, toon(0xc9c0b0), doorX, 0.12, fz + 0.45, 0.02); // 문 앞 돌계단
  const winAt = (x, y, ww = 0.9, hh = 1.3) => {
    winQuad(wins, g, ww, hh, x, y, fz + 0.02, 0, r() < 0.12 ? 3 : (r() * 3) | 0); // 3 = 밤에 꺼진 창 (12%만 — 밤 골목 창 불 많이)
    rbox(g, ww + 0.22, 0.1, 0.22, trim, x, y - hh / 2 - 0.05, fz + 0.08, 0.01);
    if (r() < 0.75) for (const s of [-1, 1]) {
      rbox(g, ww * 0.52, hh, 0.06, shut, x + s * (ww * 0.5 + ww * 0.28), y, fz + 0.05, 0.01);
      for (let k = 1; k < 6; k++) rbox(g, ww * 0.5, 0.025, 0.07, slat, x + s * (ww * 0.5 + ww * 0.28), y - hh / 2 + (hh * k) / 6, fz + 0.07, 0);
    }
    if (r() < 0.4) { // 창 밑 꽃 상자
      rbox(g, ww + 0.1, 0.22, 0.28, toon(0x8a5a36), x, y - hh / 2 - 0.2, fz + 0.18, 0.02);
      const fb = new THREE.Group(); fb.position.y = y - hh / 2 - 0.12; g.add(fb); bush(fb, x, fz + 0.2, 0.32, r() < 0.5 ? 0xd94a5a : 0xe88aa0);
    }
  };
  const gx = -doorX * 0.55;
  if (w > 4.4 && r() < 0.35) { // 작은 가게 차양
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w * 0.55, 0.06, 1.1), toon([0xc94f3d, 0x3d7a5f, 0x3d5f9a][(r() * 3) | 0])); aw.position.set(gx, 2.45, fz + 0.5); aw.rotation.x = 0.3; g.add(aw);
    winAt(gx, 1.35, w * 0.45, 1.6);
  } else winAt(gx, 1.5);
  // 위층 창 (폭에 따라 1~2개) · 2층 발코니 가끔
  for (let f = 1; f < n; f++) {
    const y = f * fh + 1.45, cnt = w > 4.8 ? 2 : 1;
    for (let i = 0; i < cnt; i++) winAt(cnt === 1 ? 0 : (i ? 1 : -1) * w * 0.24, y);
    if (f === 1 && r() < 0.45) {
      rbox(g, Math.min(2.2, w - 0.6), 0.12, 0.7, trim, 0, y - 0.75, fz + 0.35, 0.01);
      for (let x = -1; x <= 1.01; x += 0.25) rbox(g, 0.03, 0.8, 0.03, toon(0x2f3338), x * Math.min(1.05, w / 2 - 0.35), y - 0.3, fz + 0.68, 0);
      rbox(g, Math.min(2.2, w - 0.6), 0.04, 0.04, toon(0x2f3338), 0, y + 0.1, fz + 0.68, 0);
    }
  }
  if (r() < 0.35) rbox(g, 0.8, 0.55, 0.4, toon(0xd8d8d4), w / 2 - 0.6, fh + 0.4, fz + 0.2, 0.02); // 실외기
  // 🏮 문 옆 벽등 (그림 V-4, 반쯤): 쇠 팔 + 등 — 밤 빛은 finishVillage 가로등 빛과 같이 (lantern = 집 기준 자리)
  let lantern = null;
  if (r() < 0.55) {
    const lx = doorX + (doorX > 0 ? -1 : 1) * 0.95, iron = toon(0x2f3338);
    rbox(g, 0.06, 0.06, 0.5, iron, lx, 3.62, fz + 0.25, 0);
    rbox(g, 0.3, 0.06, 0.3, iron, lx, 3.62, fz + 0.5, 0.01);
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.09, 0.3, 6), new THREE.MeshBasicMaterial({ color: 0xfff1c8 }));
    head.position.set(lx, 3.45, fz + 0.5); head.userData.lampHead = true; g.add(head);
    lantern = [lx, fz + 0.5];
  }
  g.traverse((m) => { if (m.isMesh && !m.userData.lampHead) m.castShadow = true; });
  return { g, H, w, D, lantern };
}
