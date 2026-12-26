// 🚗 광장 서쪽 섬 강화 전시대 — 안 움직이는 바닥·자리·공구함·타이어 (docs/dev/carup.md 4-1, 참고 그림 docs/dev/ref/carup/3-showroom.jpg)
//  광장 합치기(bakeArena)에 묶임 → 진짜 빛 없음, 밤 불빛 = userData.glow. 세운 차·이름표·강화 연출은 plazaCarup.js
import * as THREE from 'three';
import { addBox, std } from '../../arena-kit.js';
import { pathMat } from '../../campusFloor.js';
import { ISLAND_SHOW } from '../../campusLayout.js';

export const RANK_HEX = [0xf5c542, 0xcfe0f2, 0xd98a4e]; // 1·2·3위 테두리
export function buildShowPads(root) {
  const S = ISLAND_SHOW, g = new THREE.Group(); g.name = 'carup-show'; root.add(g);
  const add = (geo, m, x, y, z, cast = false) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; g.add(o); return o; };
  const glow = (color, day, night) => { const m = std(color, { emissive: color, emissiveIntensity: day, roughness: 0.6 }); m.userData.glow = [day, night]; return m; };
  const stone = std(0xb9b4a6, { roughness: 0.85 }), top = std(0xe2dccf, { roughness: 0.7 }), dark = std(0x7f8794, { roughness: 0.7 });
  // 바닥: 모서리 둥근 막돌 마당 + 얇은 돌 테두리
  const [x0, x1, z0, z1] = S.floor, slab = (m, grow, y) => {
    const a = x0 - grow, b = x1 + grow, c = -z1 - grow, d = -z0 + grow, r = 1.2 + grow, s = new THREE.Shape();
    s.moveTo(a + r, c); s.lineTo(b - r, c); s.absarc(b - r, c + r, r, -Math.PI / 2, 0); s.lineTo(b, d - r); s.absarc(b - r, d - r, r, 0, Math.PI / 2); s.lineTo(a + r, d); s.absarc(a + r, d - r, r, Math.PI / 2, Math.PI); s.lineTo(a, c + r); s.absarc(a + r, c + r, r, Math.PI, Math.PI * 1.5);
    const o = add(new THREE.ShapeGeometry(s, 6), m, 0, y, 0); o.rotation.x = -Math.PI / 2; return o;
  };
  slab(stone, 0.12, 0.036); slab(pathMat(), 0, 0.042);
  // 가운데 자리: 2단 돌 단 + 빛나는 테두리
  add(new THREE.CylinderGeometry(S.r - 0.12, S.r, 0.1, 40), dark, S.x, 0.05, S.z);
  add(new THREE.CylinderGeometry(S.r - 0.3, S.r - 0.2, S.h - 0.1, 40), top, S.x, (S.h + 0.1) / 2, S.z);
  const ring = add(new THREE.TorusGeometry(S.r - 0.4, 0.045, 6, 48), glow(0xffd98a, 0.35, 1.5), S.x, S.h + 0.005, S.z); ring.rotation.x = Math.PI / 2;
  // 뒤 자리 3개: 순위 색 테두리
  const [px, pz] = S.pad;
  S.rear.forEach((R, i) => {
    addBox(g, px, R.h, pz, top, R.x, R.h / 2, R.z).receiveShadow = true;
    const m = glow(RANK_HEX[i], 0.12, 0.9);
    for (const s of [-1, 1]) { addBox(g, px + 0.06, 0.05, 0.08, m, R.x, R.h, R.z + (s * pz) / 2); addBox(g, 0.08, 0.05, pz + 0.06, m, R.x + (s * px) / 2, R.h, R.z); }
  });
  // 빨간 공구함 (서랍 4칸 + 바퀴) · 쌓은 타이어 · 기대 둔 타이어
  const red = std(0xd03a34, { roughness: 0.5 }), redDk = std(0xb02c2a, { roughness: 0.5 }), chrome = std(0xe4eaf2, { roughness: 0.35 }), rubber = std(0x3b414d, { roughness: 0.9 });
  const box = new THREE.Group(); box.position.set(S.x + 1.55, 0.04, S.z - 3.75); box.rotation.y = Math.PI / 2 - 0.3; g.add(box);
  addBox(box, 0.8, 0.62, 0.44, red, 0, 0.38, 0).castShadow = true;
  for (let i = 0; i < 4; i++) { addBox(box, 0.7, 0.11, 0.03, redDk, 0, 0.16 + i * 0.14, 0.23); addBox(box, 0.42, 0.022, 0.03, chrome, 0, 0.18 + i * 0.14, 0.25); }
  addBox(box, 0.34, 0.03, 0.05, chrome, -0.12, 0.71, 0.04).rotation.y = 0.45;
  for (const x of [-0.3, 0.3]) for (const z of [-0.14, 0.14]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), rubber); w.rotation.z = Math.PI / 2; w.position.set(x, 0.05, z); box.add(w); }
  const tyre = new THREE.TorusGeometry(0.27, 0.115, 8, 18);
  for (let i = 0; i < 3; i++) add(tyre, rubber, S.x + 1.3, 0.15 + i * 0.22, S.z - 2.95, i === 2).rotation.x = Math.PI / 2;
  const lean = add(tyre, rubber, S.x + 1.85, 0.4, S.z - 2.85); lean.rotation.set(-0.3, 1.1, 0);
  return g;
}
