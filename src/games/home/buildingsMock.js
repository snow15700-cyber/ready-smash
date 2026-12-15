// 🏠 내 집 시안 묶음 ③ — 광장 새 건물 3채 모양 + 광장 자리 후보 (home-mock.html ?v=B-1 · B-2 · B-3 · M-1 · M-2)
import * as THREE from 'three';
import { buildCampus } from '../../campusBuild.js';
import { buildFurnitureShop, buildGarage, buildRealEstate } from './plazaBuildings.js';
import { rbox, toon } from './homeBuild.js';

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

export const BUILDING_VIEWS = [
  { id: 'B-1', size: 'B', ref: '0-4', name: '🚗 작은 차고', note: '둥근 지붕 + 민트 갈빗대 · 파란 셔터 · 빨간 로드스터 · 3.4×4.4m',
    build(k) { ground(k, 9, 10); k.root.add(buildGarage()); return { spawn: [2.3, 3.6], cam: { target: [0, 1.1, 0.8], dir: [-0.75, 0.75, 1], dist: 15 } }; } },
  { id: 'B-2', size: 'B', ref: '0-5', name: '🛋️ 가구점', note: '주황 기와 · 줄무늬 차양 · 진열창 안 소파·스탠드 · 밖 의자 세트 · 6.6×4.4m',
    build(k) { ground(k, 13, 10); k.root.add(buildFurnitureShop()); return { spawn: [-1.2, 3.6], cam: { target: [0.6, 1.6, 0.8], dir: [-0.55, 0.8, 1], dist: 19 } }; } },
  { id: 'B-3', size: 'B', ref: '0-7', name: '🏢 부동산', note: '파란 기와 · 진열창 안 집 모형 3채(1-A·2-A·3-B) · 문 위 금 열쇠 · 5.2×4.0m',
    build(k) { ground(k, 10, 9); k.root.add(buildRealEstate()); return { spawn: [-1.0, 3.4], cam: { target: [0, 1.5, 0.8], dir: [-0.55, 0.75, 1], dist: 16 } }; } },
  { id: 'M-1', size: 'M', ref: 'map', name: '자리 ① 가구점 남서 · 부동산 남동', note: '차고 = 동쪽 잔디 띠(왼쪽 아래 09시 주차 빌딩 반대편) · 가구점·부동산 문 = 북쪽(분수 쪽)',
    build(k) { return mapView(k, [[buildFurnitureShop, 'P1', '🛋️ 가구점'], [buildRealEstate, 'P2', '🏢 부동산'], [buildGarage, 'P3', '🚗 차고']]); } },
  { id: 'M-2', size: 'M', ref: 'map', name: '자리 ② 가구점 남동 · 부동산 남서', note: '차고 = 동쪽 잔디 띠 · ①과 가구점·부동산 자리만 바꿈',
    build(k) { return mapView(k, [[buildRealEstate, 'P1', '🏢 부동산'], [buildFurnitureShop, 'P2', '🛋️ 가구점'], [buildGarage, 'P3', '🚗 차고']]); } },
];
