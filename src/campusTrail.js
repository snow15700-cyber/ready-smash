// 🚶 광장 바깥 둘레길 바닥 (docs/dev/xmas.md 8단계) — 자리는 campusLayout.js TRAIL. 길은 영구(연말이 끝나도 남음).
// 광장 길(campusFloor.js pathMesh)과 같은 따뜻한 막돌, 띠 메시 하나(그리기 1번). 움직이지 않으니 광장 합치기(bakeArena)에 같이 묶임.
import * as THREE from 'three';
import { pathMat } from './campusFloor.js';
import { TRAIL, TRAIL_W } from './campusLayout.js';

// 주차 빌딩 뒤(서쪽 땅 끝)는 좁은 뒷길
export function trailWidth(x, z) {
  const k = x < -33.4 ? Math.min(1, Math.max(0, Math.min(z - 13, 34 - z) / 3)) : 0;
  return TRAIL_W - 0.5 * k;
}

// 길 가운데 점들 (0.5m 간격, 고리) + 앞 방향 + 처음부터 거리 s — 연말 장식(xmas)도 이걸 따라 놓음
let cache = null;
export function trailPoints() {
  if (cache) return cache;
  const c = new THREE.CatmullRomCurve3(TRAIL.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal');
  const pts = c.getSpacedPoints(Math.ceil(c.getLength() / 0.5));
  let len = 0;
  cache = pts.map((p, i) => {
    if (i) len += p.distanceTo(pts[i - 1]);
    const q = pts[(i + 1) % pts.length], o = pts[(i - 1 + pts.length) % pts.length];
    const d = new THREE.Vector3().subVectors(q, o).setY(0).normalize();
    return { x: p.x, z: p.z, s: len, dx: d.x, dz: d.z, w: trailWidth(p.x, p.z) };
  });
  cache.len = len;
  return cache;
}

export function trailMesh(y = 0.03) {
  const S = trailPoints(), pos = [], uv = [], idx = [];
  S.forEach((p, i) => {
    const nx = -p.dz, nz = p.dx;
    for (const sd of [-1, 1]) {
      const x = p.x + nx * sd * p.w / 2, z = p.z + nz * sd * p.w / 2;
      pos.push(x, y, z); uv.push(x / 5, -z / 5); // 광장 좌표 UV (길 막돌 무늬 5m 한 장 — campusFloor.js PATH_TILE)
    }
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, pathMat());
  m.name = 'trail'; m.receiveShadow = true; m.userData.noCast = true;
  return m;
}
