// 🚗 1인칭 운전석에서 보는 차 안 (docs/dev/village.md 28장) — 1인칭일 때만 만들고 보임, 그동안 바깥 몸통·유리는 숨김 (carSeat.js place)
//  자리 = 차 가운데 기준 원래 크기(앞 = −z), 높이·앞뒤는 눈(eye)에서 잰 값. 그리기: 차 안 한 덩어리 + 화면(계기판·거울) + 바늘 + 핸들 + 손 2 = 6번
//  시안: 드리프트 머신만, ?inside=A(천장·기둥·문까지) | B(위가 트임). 사용자가 고르기 전에는 스위치 없으면 안 나옴
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TOON } from '../../outfits.js';

const Q = typeof location === 'undefined' ? '' : (new URLSearchParams(location.search).get('inside') || '').toUpperCase();
const LOOK = { drift: { eye: [-0.42, 1.3, 0.12], w: 1.16, paint: 0x8b5cf6, base: 0x6a6379, dark: 0x3f3a4b, line: 0xc9b4ff, seat: 0x554e66, roof: 0x8a8499 } };
export const insideOf = (id) => (Q === 'A' || Q === 'B') && LOOK[id] ? { ...LOOK[id], open: Q === 'B' } : null;

const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// 화면 그림 한 장(1024×512)에 셋: 왼쪽 위 계기판 · 오른쪽 위 가운데 화면 · 아래 거울
const screens = () => cv(1024, 512, (x) => {
  x.fillStyle = '#0c0a14'; x.fillRect(0, 0, 1024, 512); x.textAlign = 'center'; x.textBaseline = 'middle';
  for (const [cx, big] of [[170, 1], [400, 0]]) {
    const r = big ? 118 : 84, cy = big ? 134 : 150; x.lineWidth = 7; x.strokeStyle = '#8b5cf6'; x.beginPath(); x.arc(cx, cy, r, Math.PI * 0.8, Math.PI * 2.2); x.stroke();
    if (!big) { x.strokeStyle = '#ff4d6d'; x.beginPath(); x.arc(cx, cy, r, Math.PI * 1.95, Math.PI * 2.2); x.stroke(); }
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.8 + (1.4 * i) / 8); x.lineWidth = i % 2 ? 3 : 6; x.strokeStyle = '#efe9ff'; x.beginPath(); x.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); x.lineTo(cx + Math.cos(a) * (r - 24), cy + Math.sin(a) * (r - 24)); x.stroke(); if (big && i % 2 === 0) { x.fillStyle = '#efe9ff'; x.font = '700 24px sans-serif'; x.fillText(i * 7.5, cx + Math.cos(a) * (r - 44), cy + Math.sin(a) * (r - 44)); } }
    x.fillStyle = '#b79bff'; x.font = '700 20px sans-serif'; x.fillText(big ? 'km/h' : 'x1000', cx, cy + r * 0.62);
  }
  x.save(); x.translate(512, 0); x.fillStyle = '#171327'; x.fillRect(0, 0, 512, 256); // 길 안내: 둥근 호수 마을
  x.strokeStyle = '#5b4a8a'; x.lineWidth = 16; for (const r of [52, 92, 132]) { x.beginPath(); x.ellipse(250, 96, r * 1.35, r * 0.8, 0, 0, 7); x.stroke(); } x.fillStyle = '#5fb4ff'; x.beginPath(); x.ellipse(250, 96, 44, 26, 0, 0, 7); x.fill();
  x.strokeStyle = '#c9b6ff'; x.lineWidth = 12; x.beginPath(); x.moveTo(250, 256); x.lineTo(250, 138); x.stroke(); x.fillStyle = '#ffd166'; x.beginPath(); x.moveTo(250, 168); x.lineTo(270, 212); x.lineTo(250, 200); x.lineTo(230, 212); x.fill();
  x.fillStyle = '#efe9ff'; x.font = '700 30px sans-serif'; x.textAlign = 'left'; x.fillText('♪', 24, 226); x.fillStyle = '#8b5cf6'; for (let i = 0; i < 7; i++) x.fillRect(54 + i * 14, 236 - [10, 22, 16, 28, 14, 24, 12][i], 9, [10, 22, 16, 28, 14, 24, 12][i]); x.restore();
  const g = x.createLinearGradient(0, 256, 0, 512); g.addColorStop(0, '#31407e'); g.addColorStop(0.5, '#7f90c8'); g.addColorStop(0.52, '#c3cdf0'); g.addColorStop(1, '#8793bd'); x.fillStyle = g; x.fillRect(0, 256, 1024, 256); // 거울: 뒤쪽 눈길
  x.fillStyle = '#4a5574'; x.beginPath(); x.moveTo(500, 388); x.lineTo(524, 388); x.lineTo(700, 512); x.lineTo(324, 512); x.fill(); x.fillStyle = '#ffd99a'; for (const [a, b, r] of [[430, 372, 5], [594, 372, 5], [330, 356, 8], [694, 356, 8]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
});

export function carInside(id, hand = 0xffffff) {
  const L = insideOf(id), [ex, ey, ez] = L.eye, W = L.w, open = L.open, geos = [], pics = [], c = new THREE.Color(), M = new THREE.Matrix4(), E = new THREE.Euler(), kept = [];
  const keep = (o) => { kept.push(o); return o; };
  // 모양 + 색 → 덩어리에. 아래로 갈수록·앞쪽 구석일수록 조금 어둡게(단색 판처럼 안 보이게)
  const put = (G, hex, x, y, z, rx = 0, ry = 0, rz = 0, flat = false) => {
    const g = G.index ? G.toNonIndexed() : G; M.makeRotationFromEuler(E.set(rx, ry, rz, 'YXZ')).setPosition(x, ey + y, ez + z); g.applyMatrix4(M); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3); c.set(hex);
    for (let i = 0; i < p.count; i++) { const h = p.getY(i) - ey, k = flat ? 1 : (0.62 + 0.38 * THREE.MathUtils.smoothstep(h, -1.15, -0.3)) * (1 + 0.16 * n.getY(i)); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); geos.push(g);
  };
  const box = (w, h, d, hex, x, y, z, rx, ry, rz) => put(new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.32), hex, x, y, z, rx, ry, rz);
  const bar = (a, b, t, hex) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), G = new RoundedBoxGeometry(t, t * 1.3, d.length() + t * 0.5, 2, t * 0.3), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); G.applyQuaternion(q); A.add(B).multiplyScalar(0.5); put(G, hex, A.x, A.y, A.z); };
  const pic = (w, h, u, x, y, z, rx = 0, ry = 0) => { const g = new THREE.PlaneGeometry(w, h), a = g.attributes.uv; for (let i = 0; i < 4; i++) a.setXY(i, u[0] + (u[2] - u[0]) * a.getX(i), 1 - u[3] + (u[3] - u[1]) * a.getY(i)); g.applyMatrix4(M.makeRotationFromEuler(E.set(rx, ry, 0, 'YXZ')).setPosition(x, ey + y, ez + z)); pics.push(g); };

  /* 계기판: 옆모습을 좌우로 쭉 민 것 */
  const low = open ? -0.05 : 0;
  { const s = new THREE.Shape(); for (const [i, [z, y]] of [[1.62, -0.42], [1.3, -0.375], [1.02, -0.37], [0.95, -0.4], [0.97, -0.6], [0.86, -0.68], [0.88, -0.82], [1.12, -1.2], [1.62, -1.2]].entries()) (i ? s.lineTo(z, y + low) : s.moveTo(z, y + low)); s.closePath();
    const G = new THREE.ExtrudeGeometry(s, { depth: W * 2, bevelEnabled: false }); G.rotateY(Math.PI / 2); put(G, L.base, -W, 0, 0); } // 옆모습의 z(앞) → −z
  box(W * 2 - 0.04, 0.014, 0.014, L.line, 0, -0.373 + low, -1.0); // 박음질 줄
  box(W * 2 - 0.1, 0.05, 0.02, L.paint, 0, -0.5 + low, -0.955); // 보랏빛 장식 띠
  // 계기판 갓 + 화면들
  { const G = new THREE.CylinderGeometry(0.25, 0.27, 0.2, 28, 1, true, Math.PI * 0.5, Math.PI); G.rotateX(Math.PI / 2); G.scale(1, 0.62, 1); put(G, L.dark, ex, -0.51 + low, -0.97); const T = new THREE.TorusGeometry(0.25, 0.018, 8, 28, Math.PI); T.scale(1, 0.62, 1); put(T, L.dark, ex, -0.51 + low, -0.87); }
  box(0.48, 0.22, 0.05, L.dark, ex, -0.51 + low, -0.925, -0.25); pic(0.4, 0.2, [0, 0, 0.5, 0.5], ex, -0.5 + low, -0.893, -0.25);
  box(0.46, 0.27, 0.05, L.dark, 0.2, -0.44 + low, -0.88, -0.18, -0.22); pic(0.42, 0.21, [0.5, 0, 1, 0.5], 0.193, -0.434 + low, -0.849, -0.18, -0.22);
  for (const x of [0.62, 0.94, -1.02]) { const y = -0.5 + low; put(new THREE.TorusGeometry(0.072, 0.014, 8, 20), L.line, x, y, -0.94); put(new THREE.CylinderGeometry(0.066, 0.066, 0.02, 18), L.dark, x, y, -0.945, Math.PI / 2); for (const d of [-0.028, 0.004, 0.036]) box(0.11, 0.008, 0.012, L.base, x, y + d, -0.93); }
  box(0.6, 0.012, 0.02, L.dark, 0.78, -0.63 + low, -0.955); // 앞 서랍 틈
  /* 앞 보닛(차 색) + 가운데 두 줄 */
  { const s = new THREE.Shape(); for (const [i, [z, y]] of [[1.5, -0.47], [1.62, -0.41], [2.25, -0.45], [2.62, -0.55], [2.62, -0.9], [1.5, -0.9]].entries()) (i ? s.lineTo(z, y + low) : s.moveTo(z, y + low)); s.closePath(); const G = new THREE.ExtrudeGeometry(s, { depth: W * 1.86, bevelEnabled: false }); G.rotateY(Math.PI / 2); put(G, L.paint, -W * 0.93, 0, 0, 0, 0, 0, true); }
  for (const s of [-1, 1]) { box(0.24, 0.07, 0.95, L.paint, s * (W - 0.1), -0.43 + low, -2.1, 0.06); box(0.07, 0.02, 0.5, L.dark, s * 0.36, -0.425 + low, -1.95, 0.05); }
  for (const s of [-1, 1]) box(0.5, 0.08, 1.1, L.paint, s * (W + 0.14), -0.42 + low, -1.62, 0.03); // 앞바퀴 위 덮개
  /* 바닥 · 가운데 칸막이(변속 막대 · 드리프트용 손브레이크) */
  box(W * 2, 0.06, 3.2, L.dark, 0, -1.2, 0.1); box(0.3, 0.36, 1.5, L.base, 0, -0.98, -0.2); box(0.24, 0.02, 0.5, L.dark, 0, -0.795, -0.42);
  bar([0, -0.79, -0.5], [0, -0.6, -0.46], 0.03, 0xc9ccd6); put(new THREE.SphereGeometry(0.048, 14, 10), L.paint, 0, -0.58, -0.455); bar([0.07, -0.8, -0.05], [0.07, -0.58, -0.3], 0.045, L.line);
  /* 옆문 + 옆거울 */
  const sill = open ? -0.44 : -0.27;
  for (const s of [-1, 1]) {
    box(0.1, 1.2 + sill, 2.1, L.base, s * (W - 0.02), (sill - 1.2) / 2, -0.45); box(0.13, 0.05, 2.2, L.dark, s * (W - 0.03), sill, -0.45); box(0.03, 0.2, 1.3, L.paint, s * (W - 0.075), sill - 0.24, -0.4); // 안쪽 판 · 창턱 · 차 색 판
    box(0.14, 0.06, 0.7, L.dark, s * (W - 0.12), sill - 0.42, -0.25); box(0.03, 0.03, 0.2, 0xc9ccd6, s * (W - 0.1), sill - 0.16, -0.72); // 팔걸이 · 손잡이
    box(0.12, 0.1, 3.4, L.paint, s * (W + 0.09), sill - 0.06, 0.1); // 바깥 차체
    const mx = s * (W + 0.32), my = sill + 0.14, tilt = s * -0.5; bar([s * (W + 0.06), sill + 0.02, -1.08], [mx, my - 0.04, -1.1], 0.05, L.dark); box(0.36, 0.22, 0.13, L.paint, mx, my, -1.1, 0, tilt); pic(0.3, 0.165, s < 0 ? [0.1, 0.52, 0.5, 0.98] : [0.5, 0.52, 0.9, 0.98], mx - Math.sin(-tilt) * 0.069, my, -1.1 + Math.cos(tilt) * 0.069, 0, tilt);
  }
  for (const s of [-1, 1]) { box(0.12, 1.2 + sill, 1.6, L.base, s * (W - 0.06), (sill - 1.2) / 2, 1.35); box(0.16, 0.05, 1.6, L.dark, s * (W - 0.05), sill, 1.35); } // 뒷자리 옆판 (뒷바퀴를 가림)
  /* 의자 (내 의자 등받이는 뒤를 볼 때 가리지 않게 낮게) */
  const chair = (x, z, top, w = 0.62) => { box(w, 0.2, 0.6, L.seat, x, -0.92, z - 0.42); for (const s of [-1, 1]) box(0.1, 0.24, 0.56, L.paint, x + s * w * 0.46, -0.88, z - 0.42); const h = top + 0.9; box(w, h, 0.16, L.seat, x, -0.9 + h / 2, z, 0.12); for (const s of [-1, 1]) box(0.1, h * 0.72, 0.2, L.paint, x + s * w * 0.46, -0.9 + h * 0.42, z - 0.03, 0.12); if (top > -0.2) box(0.3, 0.2, 0.13, L.seat, x, top + 0.12, z + 0.05, 0.1); };
  chair(ex, 0.42, -0.36); chair(-ex, 0.42, -0.12); box(W * 1.8, 0.2, 0.6, L.seat, 0, -0.92, 1.05); box(W * 1.8, 0.62, 0.18, L.seat, 0, -0.6, 1.42, 0.16); for (const x of [-0.3, 0.3]) box(0.03, 0.6, 0.02, L.line, x, -0.6, 1.32, 0.16);
  /* 뒤: 선반 · 트렁크 · 날개 */
  box(W * 2, 0.06, 0.6, L.dark, 0, -0.34, 1.72); box(W * 1.9, 0.12, 0.7, L.paint, 0, -0.4, 2.2); for (const s of [-1, 1]) box(0.06, 0.26, 0.16, L.dark, s * 0.72, -0.23, 2.36); box(W * 2, 0.05, 0.3, L.dark, 0, -0.08, 2.38, 0.08);
  if (!open) { /* 천장 · 기둥 · 앞유리 틀 · 해 가리개 · 뒷거울 */
    const T = 0.4, R = W - 0.14; box(R * 2 + 0.1, 0.05, 2.25, L.roof, 0, T + 0.03, 0.42); box(R * 2 + 0.06, 0.06, 0.09, L.dark, 0, T - 0.005, -0.72);
    for (const s of [-1, 1]) {
      bar([s * (W - 0.01), -0.4, -1.6], [s * R, T, -0.72], 0.062, L.dark); bar([s * R, T - 0.01, -0.72], [s * R, T - 0.01, 1.5], 0.06, L.dark); // 앞 기둥 · 창 위
      bar([s * (W - 0.02), sill, 0.58], [s * R, T, 0.5], 0.09, L.dark); bar([s * (W - 0.05), -0.34, 1.95], [s * R, T, 1.5], 0.1, L.dark); // 가운데 · 뒤 기둥
      box(0.62, 0.02, 0.2, L.base, s * 0.46, T - 0.02, -0.56, 0.12);
    }
    box(R * 2, 0.06, 0.08, L.dark, 0, T, 1.52); bar([0.02, T, -0.72], [0.02, T - 0.12, -0.78], 0.025, L.dark); box(0.44, 0.13, 0.05, L.dark, 0.02, T - 0.16, -0.8, 0.12, -0.18); pic(0.4, 0.1, [0.15, 0.56, 0.85, 0.94], 0.016, T - 0.164, -0.772, 0.12, -0.18);
  }
  const g = new THREE.Group(); g.name = 'carInside';
  const toon = keep(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON })); g.add(new THREE.Mesh(keep(mergeGeometries(geos)), toon));
  const map = keep(screens()), basic = keep(new THREE.MeshBasicMaterial({ map })); g.add(new THREE.Mesh(keep(mergeGeometries(pics)), basic)); [...geos, ...pics].forEach((q) => q.dispose());
  /* 바늘 (속도) */
  const nG = keep(new THREE.PlaneGeometry(0.007, 0.085)); nG.translate(0, 0.036, 0); const needle = new THREE.Mesh(nG, keep(new THREE.MeshBasicMaterial({ color: 0xff5470 }))), dial = new THREE.Group(); dial.rotation.x = -0.25; dial.position.set(ex - 0.2 + (0.4 * 170) / 512, ey - 0.5 + low, ez - 0.893); dial.translateY(0.1 - (0.2 * 134) / 256); dial.translateZ(0.004); dial.add(needle); g.add(dial);
  /* 핸들 + 두 손 */
  const wheel = new THREE.Group(), hub = new THREE.Group(), wg = []; hub.position.set(ex, ey - 0.5 + low, ez - 0.68); hub.rotation.x = -0.36; hub.add(wheel); g.add(hub);
  const wput = (G, hex, x, y, z, rz = 0) => { const n = geos.length; const e0 = [ey, ez]; put(G, hex, x, y - e0[0], z - e0[1], 0, 0, rz, true); wg.push(geos.splice(n)[0]); };
  wput(new THREE.TorusGeometry(0.21, 0.022, 10, 36), L.dark, 0, 0, 0); for (const [a, l] of [[0, 0.17], [Math.PI, 0.17], [-Math.PI / 2, 0.17]]) wput(new RoundedBoxGeometry(l, 0.045, 0.022, 2, 0.008), 0x8d8f9c, Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.012, a);
  wput(new THREE.CylinderGeometry(0.068, 0.074, 0.035, 22).rotateX(Math.PI / 2), L.base, 0, 0, 0.004); wput(new THREE.TorusGeometry(0.05, 0.007, 6, 20), L.line, 0, 0, 0.024); wput(new RoundedBoxGeometry(0.05, 0.03, 0.03, 2, 0.008), L.paint, 0, 0.21, 0.004);
  wheel.add(new THREE.Mesh(keep(mergeGeometries(wg)), toon)); wg.forEach((q) => q.dispose());
  const hm = keep(new THREE.MeshLambertMaterial({ color: hand })), hg = keep(new THREE.SphereGeometry(0.07, 20, 14)); for (const s of [-1, 1]) { const m = new THREE.Mesh(hg, hm); m.position.set(s * 0.205, 0.03, 0.03); m.scale.set(0.92, 1.05, 0.95); wheel.add(m); }
  return {
    g, eye: L.eye,
    set(speed, turn, night) { wheel.rotation.z = Math.max(-1.5, Math.min(1.5, turn * 2.4)); const a = Math.PI * (0.8 + 1.4 * Math.min(1, speed)); needle.rotation.z = -a - Math.PI / 2; basic.color.setScalar(0.92 - 0.12 * night); toon.emissive.setRGB(0.035 * night, 0.03 * night, 0.05 * night); },
    dispose() { g.removeFromParent(); kept.forEach((o) => o.dispose()); },
  };
}
