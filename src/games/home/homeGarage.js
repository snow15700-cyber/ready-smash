// 🚗 집 앞 차고 (home.md 6-4, 12/18 사용자: 집 옆 진짜 차고 · 집에 딸려 공짜 · 내가 고른 09시 차 한 대)
// 모양 = 광장 섬 차고와 같음(plazaBuildings.js buildGarage, 참고 그림 0-4). 자리 = 집 오른쪽 바깥, 셔터가 앞(+z, 카메라 쪽)을 봄.
// 집 안에서 걸어 나가지는 않음 — 보기만 (2-2단계 '내 차 타고 집에 가기'에서 내린 차가 서는 곳).
import * as THREE from 'three';
import { buildGarage } from './plazaBuildings.js';
import { rbox, toon } from './homeBuild.js';
import { makeHomeCar } from './homeCars.js';
import { parkedCar } from '../village/carMesh.js';

export const GARAGE_GAP = 1.05; // 집 오른쪽 벽 ~ 차고 화단 사이

// 🛣️ 길 쪽 틀 (12/20 사용자: 집을 돌리기): kit.roadYaw = 길 쪽 틀(길 = +z) → 집 틀로 돌리는 각. 차고·차 길은 길 쪽 틀에서 정함
//  rot(x, z, a) = three rotation.y = a 와 같은 돌림
export const rot = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), -x * Math.sin(a) + z * Math.cos(a)];
// 집 바닥(kit.rooms)을 길 쪽 틀로 본 네모 [x0, z0, x1, z1]
export function roadRooms(kit) {
  const a = -(kit.roadYaw || 0); let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
  for (const r of kit.rooms) for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x0, r.z1], [r.x1, r.z1]]) {
    const [u, v] = rot(x, z, a); x0 = Math.min(x0, u); x1 = Math.max(x1, u); z0 = Math.min(z0, v); z1 = Math.max(z1, v);
  }
  return [x0, z0, x1, z1];
}
// 차고 자리: 길 쪽 틀 [x, z] (집 오른쪽 바깥, 셔터 = 길 쪽 벽 줄)
export function garageSpotRoad(kit) {
  const [, , x1, z1] = roadRooms(kit);
  return [x1 + GARAGE_GAP + 0.98 + 1.7, z1 - 2.35]; // 화단(0.98) + 차고 반 폭(1.7) · 셔터 = 집 길 쪽 벽 줄
}
// 차고 자리: 집 틀 [x, z] (차고 그룹 가운데)
export function garageSpot(kit) { const [x, z] = garageSpotRoad(kit); return rot(x, z, kit.roadYaw || 0); }

// kit.root에 차고 + 집까지 디딤돌을 붙임 → 그룹 (car = 09시 차 id) · 그룹은 길 쪽 틀(돌림 = kit.roadYaw)
// lk = 강화한 모습 숫자(carup/lookCode.js) · ren = 그림판
export function addHomeGarage(kit, car = 'roadster', lk = 0, ren = null, lodge = null) { // lodge = 🏔️ 산장 겉 (lodgeSkin.js)
  const [gx, gz] = garageSpotRoad(kit);
  const root = new THREE.Group(); root.name = 'homeGarage'; root.rotation.y = kit.roadYaw || 0;
  // (12/20 잔디 판 없앰 — 집 바깥 잔디·풀·나무는 나중에 🏓 탁구 아이템 배경으로)
  // 집 앞 ~ 차고 앞 돌길과 이어지는 납작한 디딤돌 3개
  const stone = toon(0xd9d2c4);
  for (let i = 0; i < 3; i++) rbox(root, 0.42, 0.05, 0.34, stone, gx - 2.0 - i * 0.62, 0.0, gz + 2.35 + 1.1 + (i % 2) * 0.18, 0.06);
  const g = buildGarage({ light: false, car, open: true, plants: false, shell: lodge?.garage() });
  g.position.set(gx, 0, gz);
  root.add(g);
  root.userData.car = g.userData.car; g.userData.car.userData.carId = car;
  kit.root.add(root);
  if (lk) setGarageCar(root, car, lk, ren);
  return root;
}

// 세운 차만 바꿔 끼우기 (꾸미기 🚗 탭 미리보기) — 자리·크기는 buildGarage와 같게 (0.62배 · 앞이 문턱 D/2 − 0.08)
export function setGarageCar(root, car, lk = 0, ren = null) {
  const old = root?.userData.car, S = old && (root.userData.slot ||= old.position.clone());
  if (!old?.parent || (old.userData.carId === car && (old.userData.lk || 0) === lk)) return;
  let cm;
  if (lk && ren) { cm = new THREE.Group(); const m = parkedCar(car, lk, ren, 0.4); m.geometry.computeBoundingBox(); const z = m.geometry.boundingBox.getCenter(new THREE.Vector3()).z; m.position.set(0.3, 0.02 - S.y, -z); cm.add(m); cm.position.set(S.x, S.y, z); cm.userData.free = m.userData.free; } // 강화한 차 (모양에 자리가 이미 들어 있음 → 그룹 자리 = 차 가운데)
  else {
    cm = makeHomeCar(car, { parked: true }); cm.scale.setScalar(0.62); cm.rotation.y = Math.PI;
    const bb = new THREE.Box3().setFromObject(cm); cm.position.set(S.x, S.y, 4.4 / 2 - 0.08 - bb.max.z);
  }
  old.userData.free?.(); cm.userData.carId = car; cm.userData.lk = lk;
  old.parent.add(cm); old.removeFromParent();
  root.userData.car = cm;
}
