// 🧱 광장 안쪽 다듬기 (docs/dev/xmas.md 8-3 · 8-4 ⑤) — 영구(연말 스위치와 상관없음), campusBuild.js
//   12/12 사용자 확정: 바닥 A · 화분 A (B안 코드는 'b'로 남겨 둠 — 다시 비교하려면 ?inner=b)
//   ① 탁구대 구역 바닥(사람 대결 3개 + 김제빵): A 코트 선(밝은 화강석 네모 + 흰 선) · B 둥근 포장(따뜻한 돌 원 + 밝은 테두리, 분수 포장과 같은 느낌)
//      — 불꽃 원(반지름 6m)보다 안쪽(가장 먼 곳 4.4m)이라 경기 중 고리와 안 겹침
//   ② 돌바닥↔잔디 경계 낮은 화강석 연석(높이 10cm — 걷기는 그대로, 막지 않음) · 광장 안 잔디밭 테두리도
//   ③ 빈 곳 화분 4개(campusLayout.js PLANTERS, 걷기 막기 arena-plaza.js): A 네모 화강석 화분 + 둥근 덤불 · B 둥근 화분 + 작은 나무
// 노트북 규칙: 같은 모양은 InstancedMesh 하나 · 연석은 상자 몇 개(합쳐짐) · 작은 것은 그림자 안 드리움
import * as THREE from 'three';
import { canvasTex } from './arena-kit.js';
import { KIM_SPOT, LAWNS, PLANTERS, TABLE_SPOTS } from './campusLayout.js';

const INNER_Q = new URLSearchParams(location.search).get('inner'); // 비교용: ?inner=b 면 버린 B안
const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });
const flat = (mesh, y) => { mesh.rotation.x = -Math.PI / 2; mesh.position.y = y; mesh.receiveShadow = true; mesh.userData.noCast = true; return mesh; };
const deco = (m) => { m.material.polygonOffset = true; m.material.polygonOffsetFactor = -1; m.material.polygonOffsetUnits = -1; return m; };

// ① 코트 바닥 그림 (한 장을 탁구대 4개가 같이 씀)
function courtTex(kind) {
  return canvasTex(512, 320, (g) => {
    if (kind === 'a') {
      g.fillStyle = 'rgba(150,152,156,0.9)'; g.fillRect(0, 0, 512, 320); // 밝은 화강석 판
      g.fillStyle = 'rgba(0,0,0,0.08)';
      for (let x = 0; x < 512; x += 64) g.fillRect(x, 0, 2, 320);
      for (let y = 0; y < 320; y += 64) g.fillRect(0, y, 512, 2);
      g.strokeStyle = 'rgba(245,245,240,0.95)'; g.lineWidth = 8; g.strokeRect(14, 14, 484, 292); // 바깥 흰 선
      g.lineWidth = 4; g.beginPath(); g.moveTo(256, 14); g.lineTo(256, 306); g.stroke(); // 가운데 선(네트 줄)
    } else {
      const R = 160;
      g.translate(256, 160);
      g.fillStyle = 'rgba(160,128,96,0.92)'; g.beginPath(); g.arc(0, 0, R - 6, 0, Math.PI * 2); g.fill(); // 따뜻한 갈색 돌
      g.strokeStyle = 'rgba(90,70,52,0.35)'; g.lineWidth = 2;
      for (let r = 40; r < R - 20; r += 32) { g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); } // 동심원 줄눈
      for (let a = 0; a < 24; a++) { const t = (a / 24) * Math.PI * 2; g.beginPath(); g.moveTo(Math.cos(t) * 40, Math.sin(t) * 40); g.lineTo(Math.cos(t) * (R - 20), Math.sin(t) * (R - 20)); g.stroke(); }
      g.strokeStyle = 'rgba(214,206,190,0.95)'; g.lineWidth = 16; g.beginPath(); g.arc(0, 0, R - 12, 0, Math.PI * 2); g.stroke(); // 밝은 테두리 띠
    }
  });
}
function courts(kind, root) {
  const tex = courtTex(kind);
  const mat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, depthWrite: false });
  // A: 7.6 × 4.75m 네모 · B: 지름 8.8m 원 (그림이 512×320이라 원은 세로 기준으로 맞춤)
  const [w, d] = kind === 'a' ? [7.6, 4.75] : [8.8 * 512 / 320, 8.8];
  for (const [x, z] of [...TABLE_SPOTS, KIM_SPOT]) {
    const m = deco(flat(new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat), 0.014));
    m.position.x = x; m.position.z = z; m.renderOrder = -1; root.add(m); // 먼저 그려서 서는 자리 주황·파랑 고리가 위에 보이게
  }
}

// ② 연석: 광장 돌바닥 바깥 둘레(−22.5..22.5 × −10.5..33.5) — 남쪽 데크·낚시 계단 길·서쪽 주차장 입구는 비움 + 광장 안 잔디밭 테두리
function curbs(root) {
  const segs = [];
  const H = 0.1, T = 0.28, X0 = -22.5, X1 = 22.5, Z0 = -10.5, Z1 = 33.5;
  const runX = (z, x0, x1) => segs.push([(x0 + x1) / 2, z, x1 - x0, T]);
  const runZ = (x, z0, z1) => segs.push([x, (z0 + z1) / 2, T, z1 - z0]);
  runX(Z0, X0, X1);
  runX(Z1, X0, 0.3); runX(Z1, 3.9, 4); runX(Z1, 18, X1); // 남: 낚시 계단 길(0.5~3.7)·데크(4~18) 비움
  runZ(X0, Z0, 21.6); runZ(X0, 25, Z1); // 서: 주차장 입구(정산소 앞) 비움
  runZ(X1, Z0, Z1);
  for (const [x0, z0, x1, z1] of LAWNS) { runX(z0, x0, x1); runX(z1, x0, x1); runZ(x0, z0, z1); runZ(x1, z0, z1); }
  const geo = new THREE.BoxGeometry(1, H, 1).translate(0, H / 2, 0);
  const m = new THREE.InstancedMesh(geo, lam(0xc9c6bf), segs.length), o = new THREE.Object3D();
  segs.forEach(([x, z, w, d], i) => { o.position.set(x, 0, z); o.scale.set(w, 1, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.receiveShadow = true; m.castShadow = false; m.userData.noCast = true;
  root.add(m);
}

// ③ 화분
function planters(kind, root) {
  const n = PLANTERS.length, o = new THREE.Object3D(), parts = [];
  const add = (geo, mat, f) => { const m = new THREE.InstancedMesh(geo, mat, n); PLANTERS.forEach(([x, z], i) => { f(o, x, z, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; m.receiveShadow = true; parts.push(m); };
  const at = (y, s = 1) => (ob, x, z, i) => { ob.position.set(x, y, z); ob.rotation.set(0, i * 1.3, 0); ob.scale.setScalar(s); };
  if (kind === 'a') {
    add(new THREE.BoxGeometry(1.5, 0.5, 1.5).translate(0, 0.25, 0), lam(0xbdb9b1), at(0));
    add(new THREE.BoxGeometry(1.3, 0.04, 1.3), lam(0x4a3828), at(0.5));
    add(new THREE.IcosahedronGeometry(0.62, 0).scale(1, 0.8, 1), lam(0x4f8f45, { flatShading: true }), at(0.95));
    add(new THREE.IcosahedronGeometry(0.4, 0).scale(1, 0.85, 1).translate(0.35, 0.15, 0.25), lam(0x5fa452, { flatShading: true }), at(0.95));
  } else {
    add(new THREE.CylinderGeometry(0.8, 0.7, 0.5, 14).translate(0, 0.25, 0), lam(0xb88a64), at(0));
    add(new THREE.CylinderGeometry(0.72, 0.72, 0.04, 14), lam(0x4a3828), at(0.5));
    add(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6).translate(0, 0.55, 0), lam(0x6d4a2e), at(0.5));
    add(new THREE.IcosahedronGeometry(0.75, 1), lam(0x4f9a4a, { flatShading: true }), at(1.85));
  }
  // 꽃 점 (화분마다 6개)
  const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), lam(0xffffff), n * 6), cs = ['#e8536b', '#f2c14e', '#ffffff'];
  PLANTERS.forEach(([x, z], i) => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + i, r = kind === 'a' ? 0.52 : 0.55; o.position.set(x + Math.cos(a) * r, 0.56, z + Math.sin(a) * r); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); fl.setMatrixAt(i * 6 + k, o.matrix); fl.setColorAt(i * 6 + k, new THREE.Color(cs[k % 3])); } });
  parts.push(fl);
  root.add(...parts);
}

export function buildPlazaInner() {
  const root = new THREE.Group(); root.name = 'plaza-inner';
  const kind = INNER_Q === 'b' ? 'b' : 'a';
  courts(kind, root); curbs(root); planters(kind, root);
  return root;
}
