// ⚽ 광장 서쪽 축구장 (보기만) — 줄무늬 잔디 + 진짜 축구장 선 + 골대 2개. 자리는 campusLayout.js PITCH·GOAL
// 가볍게: 바닥 = 판 하나(그림 1장) · 골대 기둥은 광장 합치기에 묶임 · 그물은 골대 둘을 한 모양으로(그리기 1번)
import * as THREE from 'three';
import { canvasTex, std } from './arena-kit.js';
import { GOAL, PITCH } from './campusLayout.js';

const W = PITCH.x1 - PITCH.x0, D = PITCH.z1 - PITCH.z0, CX = (PITCH.x0 + PITCH.x1) / 2, CZ = (PITCH.z0 + PITCH.z1) / 2;

function grassTex() {
  const H = 1024, k = H / D, w = Math.round(W * k); // k = 1m가 몇 점인지
  const t = canvasTex(w, H, (g) => {
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#4caf50' : '#5cbf5f'; g.fillRect(0, (i * H) / 8, w, H / 8); }
    g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineWidth = 0.1 * k;
    const m = PITCH.line * k, cx = w / 2, dot = (y) => { g.beginPath(); g.arc(cx, y, 0.12 * k, 0, 7); g.fill(); };
    const arc = (x, y, r, a0, a1) => { g.beginPath(); g.arc(x, y, r * k, a0, a1); g.stroke(); };
    g.strokeRect(m, m, w - 2 * m, H - 2 * m);
    g.beginPath(); g.moveTo(m, H / 2); g.lineTo(w - m, H / 2); g.stroke();
    arc(cx, H / 2, 1.35, 0, 7); dot(H / 2);
    for (const s of [1, -1]) { // 북쪽(위)·남쪽(아래) 골문 앞
      const y0 = s > 0 ? m : H - m, box = (bw, bd) => g.strokeRect(cx - (bw * k) / 2, s > 0 ? y0 : y0 - bd * k, bw * k, bd * k);
      box(5.4, 2.6); box(3.8, 1.0); dot(y0 + s * 1.85 * k);
      const a = Math.acos(0.75 / 1.15); arc(cx, y0 + s * 1.85 * k, 1.15, s * Math.PI / 2 - a, s * Math.PI / 2 + a); // 벌칙 구역 앞 둥근 선
      arc(m, y0, 0.4, s > 0 ? 0 : -Math.PI / 2, s > 0 ? Math.PI / 2 : 0); arc(w - m, y0, 0.4, s > 0 ? Math.PI / 2 : Math.PI, s > 0 ? Math.PI : Math.PI * 1.5); // 모서리
    }
  });
  t.anisotropy = 8;
  return t;
}

function netTex() {
  const t = canvasTex(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = 5; g.strokeRect(0, 0, 64, 64); });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

export function buildPitch() {
  const g = new THREE.Group(); g.name = 'pitch';
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshLambertMaterial({ map: grassTex() }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(CX, 0.01, CZ); grass.receiveShadow = true; g.add(grass);

  const white = std(0xf6f6f2, { roughness: 0.6 }), R = 0.055, { w, h, d } = GOAL, top = d * 0.45; // top = 윗그물 깊이(뒤로 갈수록 비스듬히 내려감)
  const bar = (a, b, r = R) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, A.distanceTo(B) + r, 8), white);
    m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.sub(A).normalize()); m.castShadow = true; g.add(m);
  };
  const pos = [], uv = [], CELL = 0.17;
  const tri = (...ps) => { for (const [p, u, v] of ps) { pos.push(...p); uv.push(u / CELL, v / CELL); } };
  for (const s of [-1, 1]) { // 북(−)·남(+) 선 위, 그물은 바깥쪽(s 방향)
    const z = s < 0 ? PITCH.z0 + PITCH.line : PITCH.z1 - PITCH.line, L = CX - w / 2, Q = CX + w / 2, zt = z + s * top, zb = z + s * d;
    bar([L, 0, z], [L, h, z]); bar([Q, 0, z], [Q, h, z]); bar([L, h, z], [Q, h, z]);
    for (const x of [L, Q]) { bar([x, h, z], [x, h, zt], 0.03); bar([x, h, zt], [x, 0.03, zb], 0.03); bar([x, 0.03, zb], [x, 0.03, z], 0.03); }
    bar([L, 0.03, zb], [Q, 0.03, zb], 0.03); bar([L, h, zt], [Q, h, zt], 0.03);
    const quad = (y0, z0, y1, z1) => { const l = Math.hypot(y1 - y0, z1 - z0), a = [[L, y0, z0], 0, 0], b = [[Q, y0, z0], w, 0], c = [[Q, y1, z1], w, l], e = [[L, y1, z1], 0, l]; tri(a, b, c); tri(a, c, e); };
    quad(h, z, h, zt); quad(h, zt, 0, zb);
    for (const x of [L, Q]) { const a = [[x, 0, z], 0, 0], b = [[x, h, z], 0, h], c = [[x, h, zt], top, h], e = [[x, 0, zb], d, 0]; tri(a, b, c); tri(a, c, e); }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); // 양면이 똑같이 밝게
  const net = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map: netTex(), transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
  net.userData.noCast = true; g.add(net);
  return g;
}
