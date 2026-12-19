// 🚗 집 앞 차고 (home.md 6-4, 12/18 사용자: 집 옆 진짜 차고 · 집에 딸려 공짜 · 내가 고른 09시 차 한 대)
// 모양 = 광장 섬 차고와 같음(plazaBuildings.js buildGarage, 참고 그림 0-4). 자리 = 집 오른쪽 바깥, 셔터가 앞(+z, 카메라 쪽)을 봄.
// 집 안에서 걸어 나가지는 않음 — 보기만 (2-2단계 '내 차 타고 집에 가기'에서 내린 차가 서는 곳).
import * as THREE from 'three';
import { buildGarage } from './plazaBuildings.js';
import { COL, rbox, toon } from './homeBuild.js';
import { makeHomeCar } from './homeCars.js';

export const GARAGE_GAP = 1.05; // 집 오른쪽 벽 ~ 차고 화단 사이

// 집 바닥(kit.rooms) 오른쪽 끝·앞 끝에 맞춘 차고 자리 [x, z] (차고 그룹 가운데)
export function garageSpot(kit) {
  let x1 = -1e9, z1 = -1e9;
  for (const r of kit.rooms) { x1 = Math.max(x1, r.x1); z1 = Math.max(z1, r.z1); }
  return [x1 + GARAGE_GAP + 0.98 + 1.7, z1 - 2.35]; // 화단(0.98) + 차고 반 폭(1.7) · 셔터 = 집 앞벽 줄
}

// kit.root에 차고 + 잔디 판 + 집까지 돌 판을 붙임 → 그룹 (car = 09시 차 id)
export function addHomeGarage(kit, car = 'roadster') {
  const [gx, gz] = garageSpot(kit);
  const root = new THREE.Group(); root.name = 'homeGarage';
  // 잔디 판 (창밖 땅과 같은 높이 · 집 오른쪽 벽부터 차고 너머까지)
  const x0 = gx - 2.7 - GARAGE_GAP + 0.1, x1 = gx + 2.6, z0 = gz - 2.8, z1 = gz + 2.35 + 3.0;
  rbox(root, x1 - x0, 0.2, z1 - z0, toon(COL.grass), (x0 + x1) / 2, -0.12, (z0 + z1) / 2, 0.06);
  // 집 앞 ~ 차고 앞 돌길과 이어지는 납작한 디딤돌 3개
  const stone = toon(0xd9d2c4);
  for (let i = 0; i < 3; i++) rbox(root, 0.42, 0.05, 0.34, stone, gx - 2.0 - i * 0.62, 0.0, gz + 2.35 + 1.1 + (i % 2) * 0.18, 0.06);
  const g = buildGarage({ light: false, car, open: true });
  g.position.set(gx, 0, gz);
  root.add(g);
  root.userData.car = g.userData.car; g.userData.car.userData.carId = car;
  kit.root.add(root);
  return root;
}

// 세운 차만 바꿔 끼우기 (꾸미기 🚗 탭 미리보기) — 자리·크기는 buildGarage와 같게 (0.62배 · 앞이 문턱 D/2 − 0.08)
export function setGarageCar(root, car) {
  const old = root?.userData.car;
  if (!old?.parent || old.userData.carId === car) return;
  const cm = makeHomeCar(car, { parked: true });
  cm.scale.setScalar(0.62); cm.rotation.y = Math.PI;
  const bb = new THREE.Box3().setFromObject(cm);
  cm.position.set(old.position.x, old.position.y, 4.4 / 2 - 0.08 - bb.max.z);
  cm.userData.carId = car;
  old.parent.add(cm); old.removeFromParent();
  root.userData.car = cm;
}
