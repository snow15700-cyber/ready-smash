// 🚗 1인칭 운전석에서 보는 차 안 (docs/dev/village.md 26-13 뒤 "1인칭 차 안") — 1인칭일 때만 만들고 보임, 그동안 바깥 몸통·유리는 숨김 (carSeat.js place)
//  자리 = 차 가운데 기준 원래 크기(앞 = −z), 높이·앞뒤는 눈(eye)에서 잰 값. 그리기: 차 안 한 덩어리 + 화면(계기판·거울) + 바늘 + 핸들 + 손 2 = 6번
//  눈썰매는 없음(바깥 모습 그대로가 좋음). 차마다 다른 것은 아래 LOOK 표 한 줄씩
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TOON } from '../../outfits.js';

// eye = 운전석 눈 [x, 높이, z] · w = 안쪽 반 너비 · fr·bk·ax = 차 가운데 ~ 앞 끝·뒤 끝·바퀴 · kind = 가운데 화면(map 길 안내 | compass 나침반 | radio 라디오 | clock 시계) · hatch = 뒤가 바로 섬(짐칸 뚜껑 없음) · open = 지붕 없음(앞유리 틀만)
const LOOK = {
  drift: { eye: [-0.42, 1.3, 0.12], w: 1.16, fr: 2.5, bk: 2.5, ax: 1.55, paint: 0x8b5cf6, base: 0x6a6379, dark: 0x3f3a4b, line: 0xc9b4ff, seat: 0x554e66, side: 0x8b5cf6, roof: 0x8a8499, rim: 0x3f3a4b, kind: 'map', ink: ['#0c0a14', '#8b5cf6', '#efe9ff'], wing: true, brake: true, vents: true },
  suv: { eye: [-0.48, 2.06, -0.1], w: 1.2, fr: 2.45, bk: 2.45, ax: 1.52, paint: 0x1d4ed8, base: 0x75614d, dark: 0x40393a, line: 0xf0d9ab, seat: 0xb07f4e, side: 0x8c6238, roof: 0xd9cdb8, rim: 0x5a3f2a, kind: 'compass', ink: ['#17120d', '#e0a458', '#fff3dc'], hatch: true, grab: true, tree: true, tall: 0.05 },
  light: { eye: [-0.42, 1.62, 0.2], w: 0.97, fr: 1.95, bk: 1.95, ax: 1.21, paint: 0x10b981, base: 0xe6ddc8, dark: 0x5f6f69, line: 0xffffff, seat: 0xf0e6d2, side: 0x10b981, roof: 0xf4efe4, rim: 0xf6efe0, kind: 'radio', ink: ['#f7f0dd', '#0f9f72', '#33443e'], hatch: true, stripes: true, dice: true, vents: true },
  time: { eye: [-0.44, 1.6, -0.02], w: 1.16, fr: 2.7, bk: 2.7, ax: 1.67, paint: 0x333333, base: 0x4c5464, dark: 0x2b303b, line: 0x22d3ee, seat: 0x3d4555, side: 0x5f6b80, roof: 0x6b7384, rim: 0x2b303b, kind: 'clock', ink: ['#06121a', '#22d3ee', '#dffaff'], neon: true, wide: true },
  roadster: { eye: [-0.45, 1.56, 0.5], w: 1.06, fr: 2.2, bk: 2.2, ax: 1.36, paint: 0xd97706, base: 0x7a5238, dark: 0x4a342a, line: 0xf5c542, seat: 0xf1dfc0, side: 0xc98a4b, roof: 0x000000, rim: 0x9a6236, kind: 'radio', ink: ['#24170f', '#f5c542', '#fff1d6'], open: true, vents: true },
};
export const insideOf = (id) => LOOK[id] || null;

const cv = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
// 화면 그림 한 장(1024×512): 왼쪽 위 계기판 · 오른쪽 위 가운데 화면 · 아래 거울 (오른쪽 아래 구석 = 빛나는 줄 색)
const screens = ({ ink: [bg, hi, fg], kind }) => cv(1024, 512, (x) => {
  const P2 = Math.PI * 2, ring = (cx, cy, r, w, c, a = 0, b = P2) => { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.arc(cx, cy, r, a, b); x.stroke(); }, ray = (cx, cy, a, r0, r1, w, c) => { x.lineWidth = w; x.strokeStyle = c; x.beginPath(); x.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); x.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); x.stroke(); }, text = (t, a, b, f, c, al = 'center') => { x.fillStyle = c; x.font = `700 ${f}px sans-serif`; x.textAlign = al; x.fillText(t, a, b); };
  x.fillStyle = bg; x.fillRect(0, 0, 1024, 512); x.textBaseline = 'middle'; x.lineCap = 'round';
  for (const [cx, big] of [[170, 1], [400, 0]]) {
    const r = big ? 118 : 84, cy = big ? 134 : 150; ring(cx, cy, r, 7, hi, Math.PI * 0.8, Math.PI * 2.2); if (!big) ring(cx, cy, r, 7, '#ff4d6d', Math.PI * 1.95, Math.PI * 2.2);
    for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.8 + (1.4 * i) / 8); ray(cx, cy, a, r - 8, r - 24, i % 2 ? 3 : 6, fg); if (big && i % 2 === 0) text(i * 7.5, cx + Math.cos(a) * (r - 44), cy + Math.sin(a) * (r - 44), 24, fg); }
    text(big ? 'km/h' : 'x1000', cx, cy + r * 0.62, 20, hi);
  }
  x.save(); x.beginPath(); x.rect(512, 0, 512, 256); x.clip(); x.translate(512, 0);
  if (kind === 'map') { // 둥근 호수 마을
    for (const r of [52, 92, 132]) { x.lineWidth = 16; x.strokeStyle = '#5b4a8a'; x.beginPath(); x.ellipse(250, 96, r * 1.35, r * 0.8, 0, 0, 7); x.stroke(); } x.fillStyle = '#5fb4ff'; x.beginPath(); x.ellipse(250, 96, 44, 26, 0, 0, 7); x.fill();
    ray(250, 138, Math.PI / 2, 0, 118, 12, '#c9b6ff'); x.fillStyle = '#ffd166'; x.beginPath(); x.moveTo(250, 168); x.lineTo(270, 212); x.lineTo(250, 200); x.lineTo(230, 212); x.fill();
    text('♪', 24, 226, 30, fg, 'left'); x.fillStyle = hi; [10, 22, 16, 28, 14, 24, 12].forEach((h, i) => x.fillRect(54 + i * 14, 236 - h, 9, h));
  } else if (kind === 'compass') {
    ring(150, 128, 98, 8, hi); for (let i = 0; i < 24; i++) ray(150, 128, (P2 * i) / 24, 88, i % 6 ? 80 : 70, i % 6 ? 3 : 6, fg); for (const [t, a, b] of [['N', 150, 70], ['S', 150, 188], ['E', 208, 129], ['W', 92, 129]]) text(t, a, b, 26, fg);
    x.fillStyle = '#ff5a4d'; x.beginPath(); x.moveTo(168, 84); x.lineTo(160, 136); x.lineTo(140, 122); x.fill(); x.fillStyle = fg; x.beginPath(); x.moveTo(132, 172); x.lineTo(160, 136); x.lineTo(140, 122); x.fill();
    x.fillStyle = hi; x.beginPath(); x.moveTo(286, 196); x.lineTo(352, 92); x.lineTo(388, 142); x.lineTo(412, 112); x.lineTo(476, 196); x.fill(); x.fillStyle = fg; x.beginPath(); x.moveTo(352, 92); x.lineTo(332, 124); x.lineTo(352, 116); x.lineTo(368, 126); x.lineTo(374, 122); x.fill(); text('−5℃', 384, 52, 40, fg);
  } else if (kind === 'radio') {
    x.lineWidth = 6; x.strokeStyle = hi; x.beginPath(); x.roundRect(26, 24, 460, 104, 16); x.stroke(); for (let i = 0; i <= 20; i++) ray(56 + i * 20, 104, -Math.PI / 2, 0, i % 5 ? 14 : 28, i % 5 ? 3 : 5, fg); [88, 94, 100, 106].forEach((t, i) => text(t, 60 + i * 128, 52, 28, fg)); x.fillStyle = '#ff5a4d'; x.fillRect(300, 34, 7, 84);
    for (const cx of [84, 428]) { ring(cx, 190, 38, 10, hi); ray(cx, 190, -2.2, 8, 26, 8, fg); } [150, 206, 262, 318].forEach((a, i) => { x.fillStyle = hi; x.beginPath(); x.roundRect(a, 168, 44, 44, 10); x.fill(); text(i + 1, a + 22, 191, 26, bg); });
  } else { // 시계: 9시 전에 도착하는 차
    ring(130, 128, 98, 8, hi); for (let i = 0; i < 12; i++) ray(130, 128, (P2 * i) / 12, 88, 74, i % 3 ? 4 : 8, fg); ray(130, 128, -Math.PI / 2 - 0.2, 0, 72, 7, hi); ray(130, 128, Math.PI * 0.94, 0, 48, 10, fg); x.fillStyle = hi; x.beginPath(); x.arc(130, 128, 9, 0, 7); x.fill();
    text('08:58', 372, 96, 74, fg); text('도착까지 2분', 372, 156, 28, hi); x.fillStyle = '#17414f'; x.fillRect(264, 192, 216, 14); x.fillStyle = hi; x.fillRect(264, 192, 168, 14);
  }
  x.restore();
  const g = x.createLinearGradient(0, 256, 0, 512); g.addColorStop(0, '#31407e'); g.addColorStop(0.5, '#7f90c8'); g.addColorStop(0.52, '#c3cdf0'); g.addColorStop(1, '#8793bd'); x.fillStyle = g; x.fillRect(0, 256, 1024, 256); // 거울: 뒤쪽 눈길
  x.fillStyle = '#4a5574'; x.beginPath(); x.moveTo(500, 388); x.lineTo(524, 388); x.lineTo(700, 512); x.lineTo(324, 512); x.fill(); x.fillStyle = '#ffd99a'; for (const [a, b, r] of [[430, 372, 5], [594, 372, 5], [330, 356, 8], [694, 356, 8]]) { x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
  x.fillStyle = hi; x.fillRect(984, 472, 40, 40);
});

export function carInside(id, hand = 0xffffff, paint = null) { // paint = 강화해서 바뀐 차 색 (11강 백금)
  const L = paint == null ? insideOf(id) : { ...insideOf(id), paint, side: paint }, [ex, ey, ez] = L.eye, W = L.w, open = !!L.open, FR = L.fr + ez, BK = L.bk - ez, AF = L.ax + ez, geos = [], pics = [], c = new THREE.Color(), M = new THREE.Matrix4(), E = new THREE.Euler(), kept = [];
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

  const lit = (w, h, x, y, z, rx = 0, ry = 0) => pic(w, h, [0.975, 0.94, 0.99, 0.98], x, y, z, rx, ry); // 빛나는 줄

  /* 계기판: 옆모습을 좌우로 쭉 민 것 */
  const low = L.tall || 0;
  { const s = new THREE.Shape(); for (const [i, [z, y]] of [[1.62, -0.42], [1.3, -0.375], [1.02, -0.37], [0.95, -0.4], [0.97, -0.6], [0.86, -0.68], [0.88, -0.82], [1.12, -1.2], [1.62, -1.2]].entries()) (i ? s.lineTo(z, y + low) : s.moveTo(z, y + low)); s.closePath();
    const G = new THREE.ExtrudeGeometry(s, { depth: W * 2, bevelEnabled: false }); G.rotateY(Math.PI / 2); put(G, L.base, -W, 0, 0); } // 옆모습의 z(앞) → −z
  if (L.neon) lit(W * 2 - 0.04, 0.016, 0, -0.386 + low, -0.984, -0.4); else box(W * 2 - 0.04, 0.014, 0.014, L.line, 0, -0.373 + low, -1.0); // 박음질 줄 · 빛나는 줄
  box(W * 2 - 0.1, 0.05, 0.02, L.neon ? L.dark : L.paint, 0, -0.5 + low, -0.955); // 장식 띠
  // 계기판 갓 + 화면들
  { const G = new THREE.CylinderGeometry(0.25, 0.27, 0.2, 28, 1, true, Math.PI * 0.5, Math.PI); G.rotateX(Math.PI / 2); G.scale(1, 0.62, 1); put(G, L.dark, ex, -0.51 + low, -0.97); const T = new THREE.TorusGeometry(0.25, 0.018, 8, 28, Math.PI); T.scale(1, 0.62, 1); put(T, L.dark, ex, -0.51 + low, -0.87); }
  box(0.48, 0.22, 0.05, L.dark, ex, -0.51 + low, -0.925, -0.25); pic(0.4, 0.2, [0, 0, 0.5, 0.5], ex, -0.5 + low, -0.893, -0.25);
  if (L.wide) { box(1.02, 0.25, 0.05, L.dark, 0.44, -0.44 + low, -0.9, -0.18, -0.08); pic(0.42, 0.21, [0.5, 0, 1, 0.5], 0.17, -0.434 + low, -0.849, -0.18, -0.08); for (const [w, d] of [[0.46, 0.05], [0.34, 0], [0.22, -0.05]]) lit(w, 0.012, 0.44 + w / 2, -0.436 + low + d, -0.846 + (d * 0.18), -0.18, -0.08); } // 옆자리까지 긴 화면
  else { box(0.46, 0.27, 0.05, L.dark, 0.2, -0.44 + low, -0.88, -0.18, -0.22); pic(0.42, 0.21, [0.5, 0, 1, 0.5], 0.193, -0.434 + low, -0.849, -0.18, -0.22); }
  for (const x of L.vents ? [0.6, W - 0.16, -(W - 0.14)] : []) { const y = -0.5 + low; put(new THREE.TorusGeometry(0.072, 0.014, 8, 20), L.line, x, y, -0.94); put(new THREE.CylinderGeometry(0.066, 0.066, 0.02, 18), L.dark, x, y, -0.945, Math.PI / 2); for (const d of [-0.028, 0.004, 0.036]) box(0.11, 0.008, 0.012, L.base, x, y + d, -0.93); }
  if (!L.vents) for (const x of [-(W - 0.16), W - 0.18]) { box(0.2, 0.13, 0.03, L.dark, x, -0.51 + low, -0.945); for (const d of [-0.035, 0, 0.035]) box(0.17, 0.01, 0.012, L.line, x, -0.51 + low + d, -0.928); } // 네모 바람구멍
  if (L.grab) { for (const x of [0.52, 0.84]) box(0.04, 0.05, 0.1, L.dark, x, -0.44 + low, -0.92); box(0.4, 0.05, 0.05, L.line, 0.68, -0.44 + low, -0.87); } // 옆자리 손잡이
  box(0.6, 0.012, 0.02, L.dark, W - 0.38, -0.63 + low, -0.955); // 앞 서랍 틈
  /* 앞 보닛(차 색) */
  { const s = new THREE.Shape(); for (const [i, [z, y]] of [[1.5, -0.47], [1.62, -0.41], [FR - 0.37, -0.45], [FR, -0.55], [FR, -0.9], [1.5, -0.9]].entries()) (i ? s.lineTo(z, y + low) : s.moveTo(z, y + low)); s.closePath(); const G = new THREE.ExtrudeGeometry(s, { depth: W * 1.86, bevelEnabled: false }); G.rotateY(Math.PI / 2); put(G, L.paint, -W * 0.93, 0, 0, 0, 0, 0, true); }
  for (const s of [-1, 1]) { box(0.24, 0.07, FR - 1.65, L.paint, s * (W - 0.1), -0.43 + low, -(FR + 1.6) / 2, 0.06); if (L.stripes) box(0.2, 0.02, FR - 1.66, 0xffffff, s * 0.24, -0.424 + low, -(FR + 1.6) / 2, 0.05); else if (!L.neon) box(0.07, 0.02, (FR - 1.6) * 0.5, L.dark, s * 0.36, -0.425 + low, -1.95, 0.05); }
  for (const s of [-1, 1]) { box(0.5, 0.08, AF - 0.55, L.paint, s * (W + 0.14), -0.42 + low, -(AF + 1.65) / 2, 0.03); box(0.32, 0.56, 0.5, L.base, s * (W - 0.14), -0.96, -1.12); } // 앞바퀴 위 덮개 · 발밑 옆판(앞바퀴를 가림)
  /* 바닥 · 가운데 칸막이(변속 막대 · 드리프트용 손브레이크) */
  box(W * 2, 0.06, 3.2, L.dark, 0, -1.2, 0.1); box(0.3, 0.36, 1.5, L.base, 0, -0.98, -0.2); box(0.24, 0.02, 0.5, L.dark, 0, -0.795, -0.42); if (L.neon) for (const s of [-1, 1]) lit(0.012, 1.3, s * 0.13, -0.797, -0.2, -Math.PI / 2);
  bar([0, -0.79, -0.5], [0, -0.6, -0.46], 0.03, 0xc9ccd6); put(new THREE.SphereGeometry(0.048, 14, 10), L.paint, 0, -0.58, -0.455); if (L.brake) bar([0.07, -0.8, -0.05], [0.07, -0.58, -0.3], 0.045, L.line);
  /* 옆문 + 옆거울 */
  const sill = open ? -0.36 : -0.27;
  for (const s of [-1, 1]) {
    box(0.1, 1.2 + sill, 2.1, L.base, s * (W - 0.02), (sill - 1.2) / 2, -0.45); box(0.13, 0.05, 2.2, L.dark, s * (W - 0.03), sill, -0.45); box(0.03, 0.2, 1.3, L.side, s * (W - 0.075), sill - 0.24, -0.4); if (L.neon) lit(1.3, 0.016, s * (W - 0.1), sill - 0.12, -0.4, 0, -s * Math.PI / 2); // 안쪽 판 · 창턱 · 차 색 판
    box(0.14, 0.06, 0.7, L.dark, s * (W - 0.12), sill - 0.42, -0.25); box(0.03, 0.03, 0.2, 0xc9ccd6, s * (W - 0.1), sill - 0.16, -0.72); // 팔걸이 · 손잡이
    box(0.12, 0.1, BK + 1.2, L.paint, s * (W + 0.09), sill - 0.06, (BK - 1.2) / 2); // 바깥 차체
    const mx = s * (W + 0.32), my = sill + 0.14, tilt = s * -0.5; bar([s * (W + 0.06), sill + 0.02, -1.08], [mx, my - 0.04, -1.1], 0.05, L.dark); box(0.36, 0.22, 0.13, L.paint, mx, my, -1.1, 0, tilt); pic(0.3, 0.165, s < 0 ? [0.1, 0.52, 0.5, 0.98] : [0.5, 0.52, 0.9, 0.98], mx - Math.sin(-tilt) * 0.069, my, -1.1 + Math.cos(tilt) * 0.069, 0, tilt);
  }
  for (const s of [-1, 1]) { const n = BK - 0.65; box(0.12, 1.2 + sill, n, L.base, s * (W - 0.06), (sill - 1.2) / 2, 0.55 + n / 2); box(0.16, 0.05, n, L.dark, s * (W - 0.05), sill, 0.55 + n / 2); } // 뒷자리 옆판 (뒷바퀴를 가림)
  /* 의자 (내 의자 등받이는 뒤를 볼 때 가리지 않게 낮게) */
  const chair = (x, z, top, w = 0.62) => { box(w, 0.2, 0.6, L.seat, x, -0.92, z - 0.42); for (const s of [-1, 1]) box(0.1, 0.24, 0.56, L.side, x + s * w * 0.46, -0.88, z - 0.42); const h = top + 0.9; box(w, h, 0.16, L.seat, x, -0.9 + h / 2, z, 0.12); for (const s of [-1, 1]) box(0.1, h * 0.72, 0.2, L.side, x + s * w * 0.46, -0.9 + h * 0.42, z - 0.03, 0.12); };
  chair(ex, 0.42, -0.36); chair(-ex, 0.42, -0.2); if (!open) { box(W * 1.8, 0.2, 0.6, L.seat, 0, -0.92, 1.05); box(W * 1.8, 0.62, 0.18, L.seat, 0, -0.6, 1.42, 0.16); for (const x of [-0.3, 0.3]) box(0.03, 0.6, 0.02, L.line, x, -0.6, 1.32, 0.16); }
  /* 뒤 */
  if (L.hatch) { box(W * 2, 0.06, BK - 1.5, L.dark, 0, -0.36, (BK + 1.5) / 2); box(W * 1.96, 0.9, 0.08, L.base, 0, -0.75, BK - 0.06); box(W * 1.96, 0.06, 0.12, L.dark, 0, sill, BK - 0.06); } // 선반 · 뒷문
  else {
    const z0 = open ? 0.75 : 1.42; box(W * 2, 0.06, 0.6, open ? L.paint : L.dark, 0, -0.34 - (open ? 0.04 : 0), z0 + 0.3); box(W * 1.9, 0.12, BK - z0 - 0.5, L.paint, 0, -0.4, (BK + z0 + 0.5) / 2); // 선반 · 트렁크
    if (L.wing) { for (const s of [-1, 1]) box(0.06, 0.26, 0.16, L.dark, s * 0.72, -0.23, BK - 0.02); box(W * 2, 0.05, 0.3, L.dark, 0, -0.08, BK, 0.08); }
    if (L.neon) lit(W * 1.7, 0.05, 0, -0.335, BK - 0.2, -Math.PI / 2);
    if (open) { box(W * 2, 0.85, 0.08, L.base, 0, -0.8, 0.76); for (const s of [-1, 1]) { put(new THREE.TorusGeometry(0.24, 0.03, 8, 20, Math.PI), 0xd5d9e2, s * -ex, -0.3, 0.78); box(0.5, 0.12, 0.7, L.paint, s * -ex, -0.32, 1.15); } } // 머리 뒤 은빛 고리 · 등 뒤 볼록한 덮개
  }
  if (open) { // 앞유리 틀 + 뒷거울 (길 위로 올라가게 높임)
    const T = 0.27, R = W - 0.1; for (const s of [-1, 1]) bar([s * (W - 0.02), -0.4, -1.45], [s * R, T, -0.95], 0.036, 0xd5d9e2); box(R * 2 + 0.04, 0.036, 0.04, 0xd5d9e2, 0, T, -0.95); bar([0.02, T, -0.95], [0.02, T - 0.07, -0.92], 0.022, L.dark); box(0.4, 0.12, 0.05, L.dark, 0.02, T - 0.1, -0.9, 0.12, -0.18); pic(0.36, 0.09, [0.15, 0.56, 0.85, 0.94], 0.016, T - 0.104, -0.872, 0.12, -0.18);
  }
  if (!open) { /* 천장 · 기둥 · 앞유리 틀 · 해 가리개 · 뒷거울 */
    const T = 0.4, R = W - 0.14, Z = L.hatch ? BK - 0.2 : 1.5; box(R * 2 + 0.1, 0.05, Z + 0.75, L.roof, 0, T + 0.03, (Z - 0.7) / 2); box(R * 2 + 0.06, 0.06, 0.09, L.dark, 0, T - 0.005, -0.72);
    for (const s of [-1, 1]) {
      bar([s * (W - 0.01), -0.4, -1.6], [s * R, T, -0.72], 0.062, L.dark); bar([s * R, T - 0.01, -0.72], [s * R, T - 0.01, Z], 0.06, L.dark); // 앞 기둥 · 창 위
      bar([s * (W - 0.02), sill, 0.58], [s * R, T, 0.5], 0.09, L.dark); bar([s * (W - 0.05), -0.34, L.hatch ? BK - 0.08 : 1.95], [s * R, T, Z], 0.1, L.dark); // 가운데 · 뒤 기둥
      box(0.62, 0.02, 0.2, L.base, s * 0.46, T - 0.02, -0.56, 0.12);
    }
    box(R * 2, 0.06, 0.08, L.dark, 0, T, Z + 0.02); bar([0.02, T, -0.72], [0.02, T - 0.12, -0.78], 0.025, L.dark); box(0.44, 0.13, 0.05, L.dark, 0.02, T - 0.16, -0.8, 0.12, -0.18); pic(0.4, 0.1, [0.15, 0.56, 0.85, 0.94], 0.016, T - 0.164, -0.772, 0.12, -0.18);
    if (L.tree) { bar([0.02, T - 0.22, -0.8], [0.02, T - 0.28, -0.8], 0.008, L.line); for (const [r, y] of [[0.028, 0.3], [0.036, 0.33], [0.044, 0.365]]) put(new THREE.ConeGeometry(r, 0.05, 10), 0x3fae6a, 0.02, T - y, -0.8); } // 나무 방향제
    if (L.dice) for (const [x, y, a] of [[-0.02, 0.3, 0.4], [0.06, 0.34, 0.9]]) { bar([0.02, T - 0.22, -0.8], [x, T - y + 0.03, -0.8], 0.008, L.dark); box(0.055, 0.055, 0.055, 0xffffff, x, T - y, -0.8, 0.2, a); box(0.018, 0.018, 0.06, 0xff6b81, x, T - y, -0.8, 0.2, a); } // 주사위
    if (L.neon) for (const s of [-1, 1]) lit(0.016, Z + 0.4, s * (R - 0.12), T - 0.002, (Z - 0.5) / 2, Math.PI / 2);
  }
  const g = new THREE.Group(); g.name = 'carInside';
  const toon = keep(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: TOON })); g.add(new THREE.Mesh(keep(mergeGeometries(geos)), toon));
  const n0 = geos.length; box(0.28, 0.17, 0.12, L.seat, -ex, -0.09, 0.47, 0.1); const restG = keep(geos.splice(n0)[0]), rest = new THREE.Mesh(restG, toon); g.add(rest);
  const map = keep(screens(L)), basic = keep(new THREE.MeshBasicMaterial({ map })); g.add(new THREE.Mesh(keep(mergeGeometries(pics)), basic)); [...geos, ...pics].forEach((q) => q.dispose());
  /* 바늘 (속도) */
  const nG = keep(new THREE.PlaneGeometry(0.007, 0.085)); nG.translate(0, 0.036, 0); const needle = new THREE.Mesh(nG, keep(new THREE.MeshBasicMaterial({ color: 0xff5470 }))), dial = new THREE.Group(); dial.rotation.x = -0.25; dial.position.set(ex - 0.2 + (0.4 * 170) / 512, ey - 0.5 + low, ez - 0.893); dial.translateY(0.1 - (0.2 * 134) / 256); dial.translateZ(0.004); dial.add(needle); g.add(dial);
  /* 핸들 + 두 손 */
  const wheel = new THREE.Group(), hub = new THREE.Group(), wg = []; hub.position.set(ex, ey - 0.5 + low, ez - 0.68); hub.rotation.x = -0.36; hub.add(wheel); g.add(hub);
  const wput = (G, hex, x, y, z, rz = 0) => { const n = geos.length; const e0 = [ey, ez]; put(G, hex, x, y - e0[0], z - e0[1], 0, 0, rz, true); wg.push(geos.splice(n)[0]); };
  wput(new THREE.TorusGeometry(0.21, 0.022, 10, 36), L.rim, 0, 0, 0); for (const [a, l] of [[0, 0.17], [Math.PI, 0.17], [-Math.PI / 2, 0.17]]) wput(new RoundedBoxGeometry(l, 0.045, 0.022, 2, 0.008), 0x8d8f9c, Math.cos(a) * 0.12, Math.sin(a) * 0.12, -0.012, a);
  wput(new THREE.CylinderGeometry(0.068, 0.074, 0.035, 22).rotateX(Math.PI / 2), L.base, 0, 0, 0.004); wput(new THREE.TorusGeometry(0.05, 0.007, 6, 20), L.line, 0, 0, 0.024); wput(new RoundedBoxGeometry(0.05, 0.03, 0.03, 2, 0.008), L.paint, 0, 0.21, 0.004);
  wheel.add(new THREE.Mesh(keep(mergeGeometries(wg)), toon)); wg.forEach((q) => q.dispose());
  const hm = keep(new THREE.MeshLambertMaterial({ color: hand })), hg = keep(new THREE.SphereGeometry(0.07, 20, 14)); for (const s of [-1, 1]) { const m = new THREE.Mesh(hg, hm); m.position.set(s * 0.205, 0.03, 0.03); m.scale.set(0.92, 1.05, 0.95); wheel.add(m); }
  return {
    g, eye: L.eye,
    set(speed, turn, night, seat = 0) { hub.visible = !seat; rest.visible = seat !== 1 && seat !== 3; // 친구 자리: 핸들은 운전자가 쥔 것을 봄 · 내 자리나 바로 앞자리의 머리 받침은 뺌
      wheel.rotation.z = Math.max(-1.5, Math.min(1.5, turn * 2.4)); const a = Math.PI * (0.8 + 1.4 * Math.min(1, speed)); needle.rotation.z = -a - Math.PI / 2; basic.color.setScalar(0.92 - 0.12 * night); toon.emissive.setRGB(0.035 * night, 0.03 * night, 0.05 * night); },
    dispose() { g.removeFromParent(); kept.forEach((o) => o.dispose()); },
  };
}
