// 🪑 쓰는 가구 — 앉는 자리·눕는 자리와 자세 (docs/dev/furniture-use.md). 지금은 시안(furnUseMock.js)에서만 씀.
// 자리 = 가구 기준 { x, z, y(앉는 면·눕는 면 높이), yaw(가구 앞 +z에서 돌린 각), kind }. 캐릭터 앞은 −z라 세울 때 +π.
import * as THREE from 'three';
import { C } from './furnKit.js';
import { toon } from './homeBuild.js';

const DINING = [Math.PI * 0.95, Math.PI * 0.25, -Math.PI * 0.4]; // furnitureNew.js dining 의자 3개와 같은 각
export const SEATS_OF = {
  chair: [{ x: 0, z: 0.03, y: 0.5, yaw: 0, kind: 'sit' }],
  paddleChair: [{ x: 0, z: 0.04, y: 0.51, yaw: 0, kind: 'sit' }],
  rockingChair: [{ x: 0, z: 0.03, y: 0.5, yaw: 0, kind: 'sit' }],
  sofa: [{ x: -0.31, z: 0.1, y: 0.45, yaw: 0, kind: 'sit' }, { x: 0.31, z: 0.1, y: 0.45, yaw: 0, kind: 'sit' }],
  dining: DINING.map((a) => ({ x: Math.sin(a) * 0.55, z: Math.cos(a) * 0.55, y: 0.465, yaw: a + Math.PI, kind: 'sit' })),
  bed: [{ x: 0, z: 0, y: 0.585, yaw: 0, kind: 'lie' }],
};

// ── 눕기 3안 (침대 기준: 머리 = −z). 몸만 눕히고 캐릭터 그룹은 방향·자리만 가짐
//  A 이불 위에 똑바로 · B 이불 덮고 머리만 · C 이불 위에 옆으로(벽 반대쪽을 봄)
export const LIE = {
  A: { name: '이불 위에 똑바로', foot: 0.5, up: 0.18 },
  B: { name: '이불 덮고 머리만', foot: 0.5, up: 0.1, cover: true },
  C: { name: '이불 위에 옆으로', foot: 0.46, up: 0.18, side: true },
};
export function liePose(char, style) {
  const S = LIE[style], b = char.body, off = char.hands?.off, off0 = off?.position.clone(), arm = char.arm, arm0 = arm.position.clone();
  return {
    foot: S.foot, up: S.up,
    tick(t) {
      const br = Math.sin(t * 1.7);
      b.rotation.set(-Math.PI / 2, S.side ? -Math.PI / 2 : Math.PI, 0, 'XYZ'); // 등이 아래로 (side = 옆구리가 아래로)
      b.position.y = br * 0.006; b.scale.set(1, 1, 1 + br * 0.015); // 천천히 숨쉬기
      // 떠 있는 두 손 = 배 위에 모음 (arm = 손보다 0.4 뒤에 있는 회전축) · 이불을 덮으면 숨김
      arm.position.set(0.08, 0.6, S.side ? 0.12 : 0.18); off?.position.set(-0.08, 0.64, S.side ? -0.28 : -0.22);
      arm.visible = !S.cover; if (off) off.visible = !S.cover;
    },
    stand() { b.rotation.set(0, 0, 0); b.position.y = 0; b.scale.set(1, 1, 1); arm.position.copy(arm0); arm.visible = true; if (off) { off.position.copy(off0); off.visible = true; } },
  };
}

// 🛏️ 덮은 이불: 침대 이불 위에 얹는, 몸만큼 볼록한 천 (민트 + 크림·빨강 줄 — furniture.js bed와 같은 줄)
export function makeCover() {
  const W = 0.98, Z0 = -0.36, Z1 = 0.94, NX = 28, NZ = 40, pos = [], col = [], idx = [];
  const mint = new THREE.Color(C.mint), red = new THREE.Color(C.red), cream = new THREE.Color(C.cream);
  const rows = [Z0, -0.16, -0.159, 0.38, 0.381, 0.46, 0.461, 0.51, 0.511, 0.81, 0.811, Z1], zs = [];
  for (let i = 0; i <= NZ; i++) zs.push(Z0 + (Z1 - Z0) * i / NZ);
  for (const z of rows) if (!zs.includes(z)) zs.push(z);
  zs.sort((a, b) => a - b);
  const sm = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
  for (const z of zs) {
    const c = z < -0.1595 ? cream : z > 0.3805 && z < 0.4605 ? cream : z > 0.5105 && z < 0.8105 ? red : mint;
    const along = 1 - sm(0.36, 0.72, z);
    for (let i = 0; i <= NX; i++) {
      const u = (i / NX) * 2 - 1, x = u * W / 2, hump = Math.exp(-((x / 0.26) ** 4)) * 0.33 * along, edge = Math.abs(u) > 0.93 ? -0.16 * (Math.abs(u) - 0.93) / 0.07 : 0;
      pos.push(x, 0.622 + hump + edge, z); col.push(c.r, c.g, c.b);
    }
  }
  const n = NX + 1;
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < NX; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), mesh = new THREE.Mesh(g, m);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
