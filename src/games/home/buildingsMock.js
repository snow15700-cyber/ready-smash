// 🏠 내 집 시안 묶음 ③ — 광장 새 건물 3채 모양 + 광장 자리 후보 (home-mock.html ?v=B-1 · B-2 · B-3 · M-1 · M-2)
import * as THREE from 'three';
import { buildCampus } from '../../campusBuild.js';
import { KIM_SPOT, TABLE_SPOTS } from '../../campusLayout.js';
import { buildFurnitureShop, buildGarage, buildRealEstate } from './plazaBuildings.js';
import { rbox, toon } from './homeBuild.js';
import { WEST_LANDS, WEST_LAYOUTS, westLandView, westLayoutView } from './westLandMock.js';

// 자리 후보 (광장 좌표 m, 위가 북쪽 −z · yaw = 그룹 돌림, 그룹 +z = 문)
export const SPOTS = {
  P1: { name: '남서 빈터', x: -12.5, z: 22, yaw: Math.PI },
  P2: { name: '남동 빈터', x: 17, z: 22, yaw: Math.PI },
  P3: { name: '동쪽 잔디 띠', x: 24.6, z: -1.5, yaw: 0 },
};
function ground(k, w, d) {
  rbox(k.root, w, 0.1, d, toon(0xd9d2c4), 0, -0.05, 0, 0.04);
  k.rooms.push({ name: '', x0: -w / 2, z0: -d / 2, x1: w / 2, z1: d / 2, area: 0 });
}
function tag(text) {
  const c = document.createElement('canvas'); c.width = 560; c.height = 96;
  const g = c.getContext('2d');
  g.fillStyle = 'rgba(224,51,60,0.95)'; g.beginPath(); g.roundRect(4, 6, 552, 84, 40); g.fill();
  g.fillStyle = '#fff'; g.font = 'bold 44px Pretendard, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 280, 50);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false })); s.scale.set(9.3, 1.6, 1); s.renderOrder = 7;
  return s;
}
function place(root, make, spot, label) {
  const S = SPOTS[spot], b = make(); b.position.set(S.x, 0, S.z); b.rotation.y = S.yaw; root.add(b);
  const t = tag(`${label} · ${spot} ${S.name}`); t.position.set(S.x, 8, S.z); root.add(t);
}
function mapView(k, combo) {
  const { root } = buildCampus(); k.root.add(root);
  for (const [make, spot, label] of combo) place(k.root, make, spot, label);
  return { noChar: true, cam: { target: [0, 0, 13], dir: [0.05, 2.0, 1], dist: 100 } };
}

// 탁구대 둘레 8m 비우기 (12/15 사용자) + 광장 넓히기 후보 땅 (보기만)
function clearView(k) {
  const { root } = buildCampus(); k.root.add(root);
  const red = new THREE.MeshBasicMaterial({ color: 0xe0333c, transparent: true, opacity: 0.32, depthWrite: false });
  for (const [x, z] of [...TABLE_SPOTS, KIM_SPOT]) {
    const c = new THREE.Mesh(new THREE.CircleGeometry(8, 48), red); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.3, z); c.renderOrder = 3; k.root.add(c);
  }
  const zone = (x0, z0, x1, z1, col, text) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.45, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.35, (z0 + z1) / 2); m.renderOrder = 3; k.root.add(m);
    const t = tag(text); t.position.set((x0 + x1) / 2, 6, (z0 + z1) / 2); k.root.add(t);
  };
  zone(35, -12, 55, 32, 0x7cc46a, 'A 동쪽 새 땅 (20m)');
  zone(-58, -12, -39, 32, 0x6fa0e0, 'B 서쪽 새 땅 (20m)');
  for (const [id, S] of Object.entries(SPOTS)) { const t = tag(`${id} ${S.name}`); t.scale.multiplyScalar(0.7); t.position.set(S.x, 5, S.z); k.root.add(t); }
  return { noChar: true, cam: { target: [-1, 0, 10], dir: [0.02, 2.4, 1], dist: 150 } };
}

// 8m를 어디부터 잴지 비교 (12/15) — 빨강 = 탁구대 가운데부터 8m 원 · 주황 선 = 탁구대 끝(모서리)부터 8m (둥근 네모)
function measureView(k) {
  const { root } = buildCampus(); k.root.add(root);
  const red = new THREE.MeshBasicMaterial({ color: 0xe0333c, transparent: true, opacity: 0.3, depthWrite: false });
  const org = new THREE.MeshBasicMaterial({ color: 0xff8a3d, transparent: true, opacity: 0.95, depthWrite: false });
  const edge = () => { // 2.74×1.525 탁구대를 8m 부풀린 둥근 네모 테두리
    const S = new THREE.Shape(), a = 1.37, b = 0.7625, R = 8, Ri = 7.7;
    const ring = (r, sh) => { sh.moveTo(a + r, -b); sh.lineTo(a + r, b); sh.absarc(a, b, r, 0, Math.PI / 2); sh.lineTo(-a, b + r); sh.absarc(-a, b, r, Math.PI / 2, Math.PI); sh.lineTo(-a - r, -b); sh.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); sh.lineTo(a, -b - r); sh.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); };
    ring(R, S); const H = new THREE.Path(); ring(Ri, H); S.holes.push(H);
    return new THREE.ShapeGeometry(S, 24);
  };
  for (const [x, z] of [...TABLE_SPOTS, KIM_SPOT]) {
    const c = new THREE.Mesh(new THREE.CircleGeometry(8, 64), red); c.rotation.x = -Math.PI / 2; c.position.set(x, 0.3, z); c.renderOrder = 3; k.root.add(c);
    const e = new THREE.Mesh(edge(), org); e.rotation.x = -Math.PI / 2; e.position.set(x, 0.34, z); e.renderOrder = 4; k.root.add(e);
  }
  return { noChar: true, cam: { target: [-2, 0, 15], dir: [0.02, 2.4, 1], dist: 78 } };
}

export const BUILDING_VIEWS = [
  { id: 'M-0b', size: 'M', ref: 'map', name: '8m 재는 법 비교', note: '빨간 원 = 탁구대 가운데부터 8m · 주황 선 = 탁구대 끝부터 8m',
    build(k) { return measureView(k); } },
  { id: 'M-0', size: 'M', ref: 'map', name: '탁구대 둘레 8m(빨간 원) + 넓힐 땅 후보', note: '빨간 원 안에는 건물을 안 놓음 · A = 동쪽 바다 쪽 새 땅 · B = 서쪽 새 땅',
    build(k) { return clearView(k); } },
  { id: 'M-3', size: 'M', ref: 'map', name: '실제 광장 + 🏝️ 서쪽 섬 (12/15)', note: '게임에 들어간 섬 · 나무 다리 2개 · 차고·부동산·가구점 (plaza.md 14장)',
    build(k) { const { root } = buildCampus(); k.root.add(root); return { noChar: true, cam: { target: [-33, 0, 8], dir: [0.02, 2.4, 1], dist: 112 } }; } },
  { id: 'B-1', size: 'B', ref: '0-4', name: '🚗 작은 차고', note: '둥근 지붕 + 민트 갈빗대 · 파란 셔터 · 빨간 로드스터 · 3.4×4.4m',
    build(k) { ground(k, 9, 10); k.root.add(buildGarage()); return { spawn: [2.3, 3.6], cam: { target: [0, 1.1, 0.8], dir: [-0.75, 0.75, 1], dist: 15 } }; } },
  { id: 'B-2', size: 'B', ref: '0-5', name: '🛋️ 가구점', note: '주황 기와 · 줄무늬 차양 · 진열창 안 소파·스탠드 · 밖 의자 세트 · 6.6×4.4m',
    build(k) { ground(k, 13, 10); k.root.add(buildFurnitureShop()); return { spawn: [-1.2, 3.6], cam: { target: [0.6, 1.6, 0.8], dir: [-0.55, 0.8, 1], dist: 19 } }; } },
  { id: 'B-3', size: 'B', ref: '0-7', name: '🏢 부동산', note: '참고 0-7 그대로 · 파란 비늘 기와 + 지붕 위 큰 금 열쇠 · 줄무늬 차양·진열창 집 모형 3채 · 옆 문·둥근 간판 · 4.6×3.7m',
    build(k) { ground(k, 10, 9); k.root.add(buildRealEstate()); return { spawn: [-3.2, 3.2], cam: { target: [0.2, 1.5, 1.0], dir: [0.6, 0.95, 1], dist: 22 } }; } },
  { id: 'M-1', size: 'M', ref: 'map', name: '자리 ① 가구점 남서 · 부동산 남동', note: '차고 = 동쪽 잔디 띠(왼쪽 아래 09시 주차 빌딩 반대편) · 가구점·부동산 문 = 북쪽(분수 쪽)',
    build(k) { return mapView(k, [[buildFurnitureShop, 'P1', '🛋️ 가구점'], [buildRealEstate, 'P2', '🏢 부동산'], [buildGarage, 'P3', '🚗 차고']]); } },
  { id: 'M-2', size: 'M', ref: 'map', name: '자리 ② 가구점 남동 · 부동산 남서', note: '차고 = 동쪽 잔디 띠 · ①과 가구점·부동산 자리만 바꿈',
    build(k) { return mapView(k, [[buildRealEstate, 'P1', '🏢 부동산'], [buildFurnitureShop, 'P2', '🛋️ 가구점'], [buildGarage, 'P3', '🚗 차고']]); } },
  ...Object.entries(WEST_LANDS).map(([n, L]) => ({ id: `W-${n}`, size: 'W', ref: 'map', name: L.name, note: L.note, build(k) { return westLandView(k, n, tag); } })),
  ...Object.entries(WEST_LAYOUTS).map(([n, L]) => ({ id: `L-${n}`, size: 'L', ref: 'map', name: L.name, note: L.note, build(k) { return westLayoutView(k, n, tag); } })),
];
