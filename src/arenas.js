// 배경(탁구 뽑기) — 체육관 대신 쓰는 장소들
// '09시' 시리즈는 사용자의 다른 게임 '09시까지 출근하세요'(snow15700-cyber/until09_new)의 코스 배경과
// 같은 모양·색으로 만든다 (그 게임 js/06-scene.js·07-car-models.js·08-pets.js·10-destination.js를 옮겨 옴)
// 좌표: 탁구대 가운데 = 원점, 탁구대 긴 쪽 = z, A팀(side 0)은 +z에서 -z를 본다. 단위 m
import { measureWalls } from './arenaWalls.js';
import * as THREE from 'three';
import { bakeArena } from './arena-bake.js';
import { batchArena } from './arena-batch.js';

import { buildCommute } from './arena-commute.js';
import { buildEvening } from './arena-evening.js';
import { buildPicnic } from './arena-picnic.js';
import { buildBeach } from './arena-beach.js';
import { buildSnow } from './arena-snow.js';
import { buildBakery } from './arena-bakery.js';
import { buildClassroom } from './arena-classroom.js';
import { buildTraining } from './arena-training.js';
import { buildParking } from './arena-parking.js';
import { buildCyber } from './arena-cyber.js';

const ARENAS = { commute: buildCommute, evening: buildEvening, picnic: buildPicnic, beach: buildBeach, snow: buildSnow, bakery: buildBakery,
  classroom: buildClassroom, training: buildTraining, parking: buildParking, cyber: buildCyber };

// opt.keepOut = [x0, z0, x1, z1] (배경 좌표): 이 땅 위의 작은 물건은 치움 — 🏠 내 집 바깥 배경(집이 탁구대 자리에 들어감, home.md 8단계)
export function buildArena(id, opt = {}) {
  const f = ARENAS[id];
  if (!f) return null;
  const tb = performance.now();
  const a = f(opt);
  const buildMs = Math.round(performance.now() - tb);
  if (opt.keepOut) clearArea(a.root, opt.keepOut);
  a.root.traverse((o) => { if (o.isMesh && !o.castShadow) o.receiveShadow = true; });
  a.walls ||= measureWalls(a.root); // 경기장 거품 안 걸을 수 있는 범위 (합치기 전에)
  // 움직이지 않는 것을 재질별로 합쳐 가볍게 (주소에 ?nobake=1이면 비교용으로 끔)
  if (!/[?&]nobake=1/.test(location.search)) {
    const t0 = performance.now();
    // 합치다가 문제가 생기면 합치지 않은 그대로 쓴다 (게임이 멈추지 않게)
    try { a.bake = { ...bakeArena(a, id, { surf: !opt.keepOut }), ms: Math.round(performance.now() - t0), buildMs }; } catch (e) { console.warn('[배경 합치기 실패, 그대로 씀]', id, e); }
    // 불빛 번짐·반투명 장식 묶기 (내 집 바깥 배경은 물건을 골라 숨기는 곳이 있어 그대로)
    if (!opt.keepOut) try { a.batch = batchArena(a); } catch (e) { console.warn('[배경 장식 묶기 실패, 그대로 씀]', id, e); }
  }
  return a;
}

// keepOut 땅과 겹치는 작은 물건(가장 긴 쪽 8m 아래)을 뺌 — 바닥·도로·바다 같은 큰 판은 그대로
function clearArea(root, [x0, z0, x1, z1]) {
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(), size = new THREE.Vector3(), out = [];
  root.traverse((o) => {
    if (!o.isMesh && !o.isPoints && !o.isSprite) return;
    box.setFromObject(o);
    if (box.isEmpty()) return;
    box.getSize(size);
    if (Math.max(size.x, size.z) > 8) return;
    if (box.max.x < x0 || box.min.x > x1 || box.max.z < z0 || box.min.z > z1) return;
    out.push(o);
  });
  for (const o of out) o.parent?.remove(o);
}
