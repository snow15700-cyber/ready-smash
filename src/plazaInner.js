// 🧱 광장 안쪽 다듬기 (docs/dev/xmas.md 8-3 · 8-4 ⑤) — 영구(연말 스위치와 상관없음), campusBuild.js
//   12/12 사용자 확정: 바닥 A · 화분 A (B안 코드는 'b'로 남겨 둠 — 다시 비교하려면 ?inner=b)
//   ① 탁구대 구역 바닥(사람 대결 3개 + 김제빵): A 코트 선(밝은 화강석 네모 + 흰 선) · B 둥근 포장(따뜻한 돌 원 + 밝은 테두리, 분수 포장과 같은 느낌)
//      — 불꽃 원(반지름 6m)보다 안쪽(가장 먼 곳 4.4m)이라 경기 중 고리와 안 겹침
//   ② 돌바닥↔잔디 경계 낮은 화강석 연석(높이 10cm — 걷기는 그대로, 막지 않음) · 광장 안 잔디밭 테두리도
//   ③ 빈 곳 화분 4개(campusLayout.js PLANTERS, 걷기 막기 arena-plaza.js): A 네모 화강석 화분 + 둥근 덤불 · B 둥근 화분 + 작은 나무
// 노트북 규칙: 같은 모양은 InstancedMesh 하나 · 연석은 상자 몇 개(합쳐짐) · 작은 것은 그림자 안 드리움
import * as THREE from 'three';
import { canvasTex } from './arena-kit.js';
import { KIM_SPOT, LAWNS, MUSEUM, PLANTERS, TABLE_SPOTS } from './campusLayout.js';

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
  runZ(X1, Z0, MUSEUM.z + MUSEUM.yard[2]); runZ(X1, MUSEUM.z + MUSEUM.yard[3], Z1); // 동: 🏛️ 역사관 마당 비움
  for (const [x0, z0, x1, z1] of LAWNS) { runX(z0, x0, x1); runX(z1, x0, x1); runZ(x0, z0, z1); runZ(x1, z0, z1); }
  const geo = new THREE.BoxGeometry(1, H, 1).translate(0, H / 2, 0);
  const m = new THREE.InstancedMesh(geo, lam(0xc9c6bf), segs.length), o = new THREE.Object3D();
  segs.forEach(([x, z, w, d], i) => { o.position.set(x, 0, z); o.scale.set(w, 1, d); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.receiveShadow = true; m.castShadow = false; m.userData.noCast = true;
  root.add(m);
}

// ③ 화분
function planters(kind, root, list = PLANTERS) {
  const n = list.length, o = new THREE.Object3D(), parts = [];
  const add = (geo, mat, f) => { const m = new THREE.InstancedMesh(geo, mat, n); list.forEach(([x, z], i) => { f(o, x, z, i); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }); m.castShadow = true; m.receiveShadow = true; parts.push(m); };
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
  list.forEach(([x, z], i) => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + i, r = kind === 'a' ? 0.52 : 0.55; o.position.set(x + Math.cos(a) * r, 0.56, z + Math.sin(a) * r); o.rotation.set(0, 0, 0); o.scale.setScalar(1); o.updateMatrix(); fl.setMatrixAt(i * 6 + k, o.matrix); fl.setColorAt(i * 6 + k, new THREE.Color(cs[k % 3])); } });
  parts.push(fl);
  root.add(...parts);
}

export function buildPlazaInner() {
  const root = new THREE.Group(); root.name = 'plaza-inner';
  const kind = INNER_Q === 'b' ? 'b' : 'a';
  courts(kind, root); curbs(root); planters(kind, root);
  return root;
}

// ─────────────────────────────────────────────────────────────
// 🧱 2차 (xmas.md 8-4 ⑤-2) — 영구, 12/12 사용자 확정: 본관 앞 = B 🌳 작은 정원 (A 🏓 탁구채 조형물은 ?inner2=a 로 비교만)
//   본관 앞 빈 곳(명예의 전당 ↔ 시계탑 사이): 돌 화단 + 나무 3그루 + 꽃
//   같이: 분수 옆 🪧 길 안내 표지판(상점 골목·쉼터·경기장/낚시·명예의 전당) · 상점 골목 가로등 2개 · 쉼터 네모 화분 2개
//   걷기 막기: arena-plaza.js blocks (STATUE·SIGNPOST·ALLEY_LAMPS·REST_PLANTERS)
const INNER2 = new URLSearchParams(location.search).get('inner2');
export const STATUE = { x: 7, z: -6.5 };
export const SIGNPOST = { x: -4, z: 6.5 };
export const ALLEY_LAMPS = [[-16.0, -3.0, 0], [-10.3, -1.5, Math.PI]];
export const REST_PLANTERS = [[9.5, -1.6], [15.8, -1.8]];
const box3 = (g, w, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; g.add(m); return m; };

function paddleStatue() {
  const g = new THREE.Group(); g.position.set(STATUE.x, 0, STATUE.z);
  const stone = lam(0xbdb9b1), dark = lam(0x55585e);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.6, 0.45, 20), stone); base.position.y = 0.225; base.castShadow = base.receiveShadow = true; g.add(base);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.1, 0.5, 20), dark); top.position.y = 0.7; top.castShadow = top.receiveShadow = true; g.add(top);
  // 탁구채: 비스듬히 선 큰 채 (빨간 면 + 검은 면 + 나무 손잡이)
  const p = new THREE.Group(); p.position.set(-0.15, 0.95, 0); p.rotation.z = 0.28; g.add(p);
  const blade = (c, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 0.06, 28), lam(c)); m.rotation.x = Math.PI / 2; m.scale.set(1, 1, 1.12); m.position.set(0, 2.05, z); m.castShadow = true; p.add(m); };
  blade(0xc8282e, 0.05); blade(0x1d1d22, -0.05);
  const wood = lam(0xd9b27c); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.96, 0.035, 6, 32), wood); rim.position.y = 2.05; rim.scale.set(1, 1.12, 1); p.add(rim);
  box3(p, 0.26, 1.05, 0.2, wood, 0, 0.55, 0);
  // 공: 채 옆 위로 튀어 오르는 주황 공 (가는 금빛 막대로 받침)
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 12), lam(0xff8a3d)); ball.position.set(1.05, 3.55, 0.15); ball.castShadow = true; g.add(ball);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.65, 6), lam(0xd8b45a)); rod.position.set(0.85, 2.2, 0.15); rod.rotation.z = 0.08; g.add(rod);
  // 앞 작은 판: '준비하시고, 스매시!'
  const t = canvasTex(512, 128, (c) => { c.fillStyle = '#2b2f36'; c.fillRect(0, 0, 512, 128); c.fillStyle = '#E5D0AC'; c.font = 'bold 54px Jua, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('준비하시고, 스매시!', 256, 66); });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.375), new THREE.MeshLambertMaterial({ map: t })); plate.position.set(0, 0.7, 1.12); plate.rotation.x = -0.1; g.add(plate);
  g.rotation.y = 0.35; // 분수 쪽(남서)을 봄
  return g;
}
function garden() {
  const g = new THREE.Group(); g.position.set(STATUE.x, 0, STATUE.z);
  box3(g, 4.4, 0.45, 3.2, lam(0xbdb9b1), 0, 0.225, 0); // 돌 화단 (가장자리에 걸터앉는 높이)
  box3(g, 4.0, 0.04, 2.8, lam(0x4a3828), 0, 0.46, 0);
  const trunk = lam(0x6d4a2e), leaf = lam(0x4f9a4a, { flatShading: true }), leaf2 = lam(0x3f7f3f, { flatShading: true });
  for (const [x, z, s] of [[-1.2, -0.5, 1.1], [0.9, -0.7, 0.9], [0.2, 0.7, 0.75]]) {
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.1, 1.4 * s, 6), trunk); tr.position.set(x, 0.46 + 0.7 * s, z); tr.castShadow = true; g.add(tr);
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85 * s, 1), s > 0.95 ? leaf2 : leaf); c.position.set(x, 0.46 + 1.75 * s, z); c.castShadow = true; g.add(c);
  }
  const fl = new THREE.InstancedMesh(new THREE.SphereGeometry(0.08, 6, 4), lam(0xffffff), 22), o = new THREE.Object3D(), cs = ['#e8536b', '#f2c14e', '#ffffff', '#b76fd0'];
  for (let i = 0; i < 22; i++) { const a = i * 2.39; o.position.set(Math.cos(a) * 1.75, 0.52, Math.sin(a) * 1.2); o.updateMatrix(); fl.setMatrixAt(i, o.matrix); fl.setColorAt(i, new THREE.Color(cs[i % 4])); }
  g.add(fl);
  return g;
}
// 🪧 길 안내 표지판: 나무 기둥 + 화살표 판 4개 (판은 그 방향을 가리킴)
function signpost() {
  const g = new THREE.Group(); g.position.set(SIGNPOST.x, 0, SIGNPOST.z);
  const wood = lam(0x8a5a36), dk = lam(0x5a3a22);
  box3(g, 0.16, 2.7, 0.16, wood, 0, 1.35, 0);
  box3(g, 0.5, 0.12, 0.5, dk, 0, 0.06, 0);
  const signs = [['🛍️ 상점 골목', Math.PI / 2, 2.3, '#c8282e'], ['☕ 쉼터 · 시계탑', -Math.PI / 2, 2.0, '#2a6fc2'], ['🏓 경기장 · 🎣 낚시', Math.PI, 1.7, '#2f8a4e'], ['🏆 명예의 전당', 0, 1.4, '#b8912e']];
  for (const [txt, dir, y, col] of signs) {
    const draw = (mirror) => canvasTex(512, 112, (c) => {
      c.fillStyle = '#f4ead6'; c.beginPath(); c.moveTo(0, 8); c.lineTo(430, 8); c.lineTo(504, 56); c.lineTo(430, 104); c.lineTo(0, 104); c.closePath(); c.fill(); // 화살표 끝 = 판의 +x (뒷면도 같은 자리)
      c.fillStyle = col; c.fillRect(0, 8, 14, 96);
      c.fillStyle = '#3a2a1c'; c.font = 'bold 50px Jua, sans-serif'; c.textBaseline = 'middle';
      const fs = Math.min(50, Math.floor(50 * 390 / c.measureText(txt).width)); c.font = `bold ${fs}px Jua, sans-serif`; // 긴 글은 판에 맞게 줄임
      if (mirror) { c.translate(512, 0); c.scale(-1, 1); c.fillText(txt, 82, 60); } else c.fillText(txt, 30, 60); // 뒷면은 글자만 거꾸로 → 뒤에서 바로 읽힘
    });
    // 판: 기둥에서 가리키는 쪽(arm 로컬 −z)으로 뻗음 · 앞면(오른쪽에서 봄)·뒷면(왼쪽에서 봄) 따로
    const arm = new THREE.Group(); arm.position.y = y; arm.rotation.y = dir; g.add(arm); // arm.rotation.y = dir → 로컬 −z 가 (−sin dir, −cos dir) 쪽
    for (const back of [false, true]) {
      const t = draw(back);
      const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.35), new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.5, side: back ? THREE.BackSide : THREE.FrontSide }));
      pl.rotation.y = Math.PI / 2; pl.position.z = -0.85; pl.castShadow = !back; arm.add(pl);
    }
  }
  return g;
}
export function buildPlazaExtras(lamp) {
  const root = new THREE.Group(); root.name = 'plaza-extras';
  root.add(INNER2 === 'a' ? paddleStatue() : garden(), signpost());
  for (const [x, z, ry] of ALLEY_LAMPS) { const l = lamp(); l.position.set(x, 0, z); l.rotation.y = ry; root.add(l); }
  // 쉼터 네모 화분 (1차 A안 화분과 같은 모양)
  planters('a', root, REST_PLANTERS);
  return root;
}
