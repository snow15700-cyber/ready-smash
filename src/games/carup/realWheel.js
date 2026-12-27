// 🛞 '광장 톤의 실차' 바퀴 (docs/dev/carup.md 3-2): 홈 파인 고무 타이어 + 살 — wire 클래식 철사살 · race 8살 · glow 빛나는 살 · steel 구멍 뚫린 철판 · five 넓은 5살 (tint = 살 색, shine = 빛 색)
import * as THREE from 'three';

export function realWheel({ kind, wr, tireW, sx, geo, mat, basicMat, tint, shine = 0xffa564 }) {
  const g = new THREE.Group(), std = (color, roughness, metalness) => mat(new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide }));
  const rr = wr * (kind === 'wire' ? 0.66 : 0.7), h = tireW / 2, rubber = std(0x1c1d1f, 0.88, 0), dark = std(0x17181a, 0.6, 0.3), metal = kind === 'wire' ? std(0xe4e8ec, 0.16, 0.92) : kind === 'race' ? std(tint ?? 0x8a5a2e, 0.32, 0.7) : kind === 'steel' ? std(tint ?? 0xc9cdd1, 0.38, 0.55) : kind === 'five' ? std(tint ?? 0xc4cad0, 0.24, 0.8) : std(tint ?? 0xd98652, 0.24, 0.75), glow = kind === 'glow' ? basicMat(shine) : null;
  const put = (q, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo(q), m); o.position.set(x, y, z); o.castShadow = m === rubber; g.add(o); return o; };
  // 단면을 축(x)으로 돌림: 옆구리가 둥글고 바닥에 홈 3줄
  const spin = (pts, seg) => { seg = Math.min(seg, 26); const q = new THREE.LatheGeometry(pts.map(([r, x]) => new THREE.Vector2(r, x)), seg); q.rotateZ(-Math.PI / 2); return q; };
  const t = [[rr, -h * 0.8], [rr + 0.03, -h * 0.97], [wr * 0.87, -h], [wr * 0.96, -h * 0.9], [wr * 0.995, -h * 0.7]];
  for (const c of [-0.3, 0.3]) t.push([wr, (c - 0.13) * h], [wr - 0.014, (c - 0.06) * h], [wr - 0.014, (c + 0.06) * h], [wr, (c + 0.13) * h]);
  t.push([wr * 0.995, h * 0.7], [wr * 0.96, h * 0.9], [wr * 0.87, h], [rr + 0.03, h * 0.97], [rr, h * 0.8]); put(spin(t, 30), rubber);
  // 테 · 안쪽 통 · 디스크
  const o = sx * h; put(spin([[rr + 0.006, h * 0.86], [rr + 0.004, h * 0.98], [rr - 0.022, h * 0.96], [rr - 0.03, h * 0.7], [rr - 0.03, -h * 0.9]].map(([r, x]) => [r, sx * x]), 30), metal);
  put(new THREE.CylinderGeometry(rr * 0.97, rr * 0.97, 0.02, 24), dark, -sx * h * 0.55).rotation.z = Math.PI / 2;
  put(new THREE.CylinderGeometry(rr * 0.66, rr * 0.66, 0.02, 24), std(0x8d9298, 0.35, 0.8), -sx * h * 0.2).rotation.z = Math.PI / 2;
  const a0 = new THREE.Vector3(), b0 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), rod = (a, b, w, d, m) => { const v = b.clone().sub(a), q = put(new THREE.BoxGeometry(w, v.length(), d), m); q.position.copy(a).add(b).multiplyScalar(0.5); q.quaternion.setFromUnitVectors(Y, v.normalize()); return q; };
  const at = (v, r, k, x) => v.set(x, Math.cos(k) * r, Math.sin(k) * r);
  if (kind === 'wire') for (let i = 0; i < 32; i++) { const k = (i / 32) * Math.PI * 2, s = i % 2 ? 1 : -1; rod(at(a0, rr * 0.2, k + s * 0.5, i % 4 < 2 ? o * 0.95 : o * 0.35), at(b0, rr - 0.02, k, o * 0.72), 0.006, 0.006, metal); }
  else if (kind === 'race') for (let i = 0; i < 8; i++) { const k = (i / 8) * Math.PI * 2; rod(at(a0, rr * 0.16, k, o * 0.72), at(b0, rr * 0.62, k, o * 0.84), 0.026, 0.04, metal); for (const s of [-1, 1]) rod(at(a0, rr * 0.56, k, o * 0.84), at(b0, rr - 0.012, k + s * 0.17, o * 0.88), 0.022, 0.022, metal); }
  else if (kind === 'steel') { // 접시처럼 파인 철판 + 둥근 구멍 + 크롬 뚜껑
    put(spin([[rr - 0.02, h * 0.5], [rr * 0.8, h * 0.42], [rr * 0.62, h * 0.74], [rr * 0.42, h * 0.8], [rr * 0.2, h * 0.7]].map(([r, x]) => [r, sx * x]), 26), metal);
    for (let i = 0; i < 10; i++) { const k = (i / 10) * Math.PI * 2, q = put(new THREE.CircleGeometry(rr * 0.085, 10), dark, o * 0.68, Math.cos(k) * rr * 0.72, Math.sin(k) * rr * 0.72); q.rotation.y = (sx * Math.PI) / 2; }
  } else if (kind === 'five') for (let i = 0; i < 5; i++) { const k = (i / 5) * Math.PI * 2; for (const s of [-1, 1]) rod(at(a0, rr * 0.14, k + s * 0.5, o * 0.74), at(b0, rr - 0.012, k + s * 0.13, o * 0.88), 0.03, rr * 0.15, metal); }
  else { for (let i = 0; i < 14; i++) { const k = (i / 14) * Math.PI * 2; rod(at(a0, rr * 0.16, k, o * 0.8), at(b0, rr - 0.015, k, o * 0.86), 0.018, 0.022, i % 2 ? glow : metal); } const q = put(new THREE.TorusGeometry(rr - 0.012, 0.009, 5, 26), glow, o * 0.95); q.rotation.y = Math.PI / 2; }
  put(new THREE.CylinderGeometry(rr * 0.2, rr * 0.24, h * 0.5, 16), metal, o * 0.72).rotation.z = Math.PI / 2;
  if (kind === 'steel') put(new THREE.SphereGeometry(rr * 0.27, 14, 5, 0, Math.PI * 2, 0, Math.PI / 2), std(0xe4e8ec, 0.16, 0.92), o * 0.8).rotation.z = (-sx * Math.PI) / 2;
  else if (kind === 'wire') { for (const k of [0, Math.PI / 2]) { const e = put(new THREE.BoxGeometry(0.022, rr * 0.62, 0.035), metal, o * 1.04); e.rotation.x = k; } } else { put(new THREE.CylinderGeometry(rr * 0.13, rr * 0.13, 0.02, 14), kind === 'glow' ? glow : dark, o * 0.98).rotation.z = Math.PI / 2; for (let i = 0; i < 5; i++) { const k = (i / 5) * Math.PI * 2; const n = put(new THREE.CylinderGeometry(0.011, 0.011, 0.02, 6), dark, o * 0.98, Math.cos(k) * rr * 0.19, Math.sin(k) * rr * 0.19); n.rotation.z = Math.PI / 2; } }
  return g;
}
