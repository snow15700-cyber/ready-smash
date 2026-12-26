// 🏛️ 역사관 1번 방 '09시의 시작' (11/3~11/10) — 목표 그림 ref/museum/5-room1.jpg (docs/dev/museum.md 5장)
// 방 12 × 8m, 앞(+z)과 천장은 열어 둠. 왼쪽 아치 = 입구 · 오른쪽 밝은 문 = 다음 방
import * as THREE from 'three';
import { M, box, cyl, sphere, group, bar, rod, tube, slab, board, seeded } from './kit.js';
import { makeCar } from '../../arena-cars.js';
import { bakeWithMoving } from '../fishing/friendBake.js';

const UI = "'Pretendard Variable', Pretendard, sans-serif", TITLE = "'Gowun Batang', serif";
const WALL = 0x48688c, CREAM = 0xe9dfcf, WOOD = 0x9a5f38, X = 6, Z0 = -4, Z1 = 4, HT = 3.7;
const glowM = (c, i = 1) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i });
// 걷기 막기 · 들어오는 곳 · 가까이 보는 전시물 (at = 서는 곳, r = 이 안이면 E, cam = 카메라 [자리, 보는 곳], hit = 누르는 상자 [x0,x1,y0,y1,z0,z1])
export const ROOM1 = {
  title: '첫 번째 방, 09시의 시작', half: [X, Z1], blocks: [{ x: 0, z: 0.35, r: 2.75 }, { x0: 4.45, x1: 6, z0: -3.1, z1: -0.45 }, { x: 4.15, z: -1.62, r: 0.36 }],
  enter: [[-6.5, 2.05], [-4.5, 2.05]],
  spots: [
    { id: 'old', act: '첫날의 09시 켜기', at: [3.45, -1.75], r: 1.0, pin: [5.0, 2.25, -1.8], hit: [4.4, 6, 0, 1.9, -3, -0.5] },
    { id: 'letter', act: '가까이 보기', at: [-4.7, -1.45], r: 1.15, pin: [-5.9, 1.6, -1.45], cam: [[-2.7, 2.0, -1.45], [-6, 1.72, -1.45]], hit: [-6, -5.8, 1.1, 3.1, -2.9, 0], t: '베타 테스트 날의 인사말', d: '게임을 처음 나눠 줄 때 만든 사람들이 함께 적은 글이에요.' },
    { id: 'rain', act: '가까이 보기', at: [-3.55, -3.0], r: 0.95, pin: [-3.55, 1.35, -3.9], cam: [[-3.55, 1.85, -1.05], [-3.55, 1.5, -4.2]], hit: [-4.8, -2.3, 0.9, 2.8, -4.1, -3.8], t: '출근길', d: '비 오는 도심을 달리는 첫 번째 코스예요. 셋 중에 가장 쉬워요.' },
    { id: 'sunset', act: '가까이 보기', at: [0, -3.2], r: 0.95, pin: [0, 1.35, -3.9], cam: [[0, 1.85, -1.05], [0, 1.5, -4.2]], hit: [-1.25, 1.25, 0.9, 2.8, -4.1, -3.8], t: '퇴근길', d: '노을 진 도시를 달리는 두 번째 코스예요.' },
    { id: 'picnic', act: '가까이 보기', at: [3.55, -3.35], r: 0.8, pin: [3.55, 1.35, -3.9], cam: [[3.55, 1.85, -1.05], [3.55, 1.5, -4.2]], hit: [2.3, 4.8, 0.9, 2.8, -4.1, -3.8], t: '소풍길', d: '강과 산을 따라가는 세 번째 코스예요. 셋 중에 가장 어려워요.' },
    { id: 'size', act: '가까이 보기', at: [4.9, 0.45], r: 0.8, pin: [5.9, 1.6, 0.35], cam: [[3.7, 2.0, 0.35], [6, 1.75, 0.35]], hit: [5.8, 6, 1.3, 2.8, -0.2, 0.9], t: '첫날의 크기', d: '파일 하나로 시작해서, 8일 동안 39번 새로 올렸어요.' },
    { id: 'car', act: '가까이 보기', at: [0, 3.55], r: 1.3, pin: [0, 1.5, 1.6], cam: [[0.4, 2.0, 5.3], [0, 0.95, 0.35]], hit: [-1.3, 1.3, 0.3, 1.6, -0.9, 1.6], t: '그때 그 차', d: '첫날의 09시에서 달리던 차예요.' },
    { id: 'next', act: '두 번째 방으로', at: [5.2, 2.05], r: 0.95, pin: [5.9, 2.35, 2.05], hit: [5.8, 6.2, 0, 2.6, 1.3, 2.8] },
    { id: 'out', act: '광장으로 나가기', at: [-5.2, 2.05], r: 0.95, pin: [-5.9, 2.35, 2.05], hit: [-6.2, -5.8, 0, 2.6, 1.3, 2.8] },
  ],
};
const lines = (c, list, x, y0, align = 'left') => { let y = y0; c.textAlign = align; c.textBaseline = 'alphabetic'; for (const [t, px, col = '#3a2c3f', font = UI, w = 600] of list) { y += px * 1.45; if (t) { c.font = `${w} ${px}px ${font}`; c.fillStyle = col; c.fillText(t, x, y); } } };
const paper = (p, w, h, x, y, z, list, o = {}) => board(p, w, h, x, y, z, (c, W, H) => { c.fillStyle = o.bg || '#fff8e8'; c.fillRect(0, 0, W, H); lines(c, list, o.center ? W / 2 : W * 0.075, o.y0 ?? 20, o.center ? 'center' : 'left'); }, { px: o.px || 1024 });

function wainscot(f, x0, x1) { // 아래 벽 장식판
  const cr = M(CREAM), w = x1 - x0, n = Math.max(1, Math.round(w / 1.15)); if (w < 0.1) return;
  box(f, w, 0.95, 0.06, cr, (x0 + x1) / 2, 0.475, 0.03); box(f, w, 0.09, 0.13, cr, (x0 + x1) / 2, 0.97, 0.05, 0.02); box(f, w, 0.18, 0.11, cr, (x0 + x1) / 2, 0.09, 0.05, 0.02);
  for (let i = 0; i < n; i++) { const c = x0 + ((i + 0.5) * w) / n, ww = w / n - 0.2; if (ww < 0.2) continue; box(f, ww, 0.54, 0.035, M(0xd6cab7), c, 0.56, 0.055, 0.01); box(f, ww - 0.1, 0.44, 0.04, cr, c, 0.56, 0.065, 0.015); }
}
function cornice(f, w) { const cr = M(CREAM); box(f, w, 0.12, 0.12, cr, 0, HT - 0.4, 0.06, 0.02); box(f, w, 0.18, 0.2, cr, 0, HT - 0.25, 0.1, 0.03); box(f, w + 0.1, 0.16, 0.34, cr, 0, HT - 0.08, 0.12, 0.03); }
function spot(p, x, y, z) { const m = M(0x9b9ea4, { metalness: 0.3, roughness: 0.45 }), g = group(p, x, y, z); cyl(g, 0.09, 0.09, 0.05, m, 0, 0.16, 0.03, 14).rotation.x = Math.PI / 2; rod(g, [0, 0.16, 0.03], [0, 0.06, 0.24], 0.022, m); const h = group(g, 0, -0.02, 0.26); h.rotation.x = 0.35; cyl(h, 0.08, 0.13, 0.26, m, 0, 0, 0, 16); cyl(h, 0.11, 0.11, 0.03, glowM(0xfff0c8, 1.4), 0, -0.13, 0, 16); }

// 코스 모형: 깊이가 있는 상자 안에 거리 (안쪽 폭 2.3 · 높이 1.45 · 깊이 0.7)
function diorama(p, x, kind) {
  const g = group(p, x, 2.0, 0), W = 2.3, H = 1.45, D = 0.72, R = seeded(kind.length * 77 + 5), c = { rain: ['#24406e', '#6d8db8'], sunset: ['#f0763f', '#ffd08a'], picnic: ['#7fc4dc', '#dff2dc'] }[kind], cr = M(CREAM);
  board(g, W, H, 0, 0, -D, (q, w, h) => { const t = q.createLinearGradient(0, 0, 0, h * 0.75); t.addColorStop(0, c[0]); t.addColorStop(1, c[1]); q.fillStyle = t; q.fillRect(0, 0, w, h);
    if (kind === 'sunset') { q.fillStyle = '#fff0b8'; q.beginPath(); q.arc(w / 2, h * 0.52, h * 0.15, 0, 7); q.fill(); }
    if (kind !== 'picnic') { q.fillStyle = kind === 'rain' ? '#33507c' : '#c4582f'; for (let i = 0; i < 15; i++) { const bw = w / 15, bh = h * (0.2 + R() * 0.3); if (kind === 'sunset' && Math.abs(i - 7) < 2) continue; q.fillRect(i * bw, h * 0.72 - bh, bw * 0.92, bh); } }
    if (kind === 'picnic') { for (const [a, b, col] of [[0.25, 0.4, '#86a7a0'], [0.72, 0.48, '#7a9c96'], [0.5, 0.33, '#9ab8ae']]) { q.fillStyle = col; q.beginPath(); q.moveTo(w * (a - 0.27), h * 0.72); q.lineTo(w * a, h * (0.72 - b)); q.lineTo(w * (a + 0.27), h * 0.72); q.fill(); } }
  }).material.emissiveIntensity = 0;
  for (const s of [-1, 1]) box(g, 0.03, H, D, M(kind === 'rain' ? 0x35507e : kind === 'sunset' ? 0xe27a48 : 0x93c9d0), s * W / 2, 0, -D / 2); box(g, W, 0.03, D, M(kind === 'rain' ? 0x2a4470 : kind === 'sunset' ? 0xef7d45 : 0x86c6da), 0, H / 2, -D / 2);
  const fl = group(g, 0, -H / 2, 0); fl.rotation.x = 0.16; box(fl, W, 0.04, D + 0.02, M(kind === 'picnic' ? 0x7dba57 : kind === 'rain' ? 0x6e7f9c : 0xc99a7c), 0, 0, -D / 2);
  if (kind === 'picnic') { const cv = new THREE.CatmullRomCurve3([[0.25, 0], [-0.05, -0.2], [0.3, -0.42], [0.1, -0.7]].map(([a, b]) => new THREE.Vector3(a, 0, b))), L = [], RR = []; for (let i = 0; i <= 16; i++) { const q = cv.getPoint(i / 16), w = 0.24 * (1 - (i / 16) * 0.72); L.push([q.x - w, q.z]); RR.unshift([q.x + w, q.z]); } slab(fl, [...L, ...RR], 0.012, M(0x62666f), 0.02); for (let i = 0; i < 7; i++) { const q = cv.getPoint(i / 7); box(fl, 0.02, 0.006, 0.05, M(0xf7f2e2), q.x, 0.037, q.z); }
    for (const [a, b, s] of [[-0.95, -0.2, 1], [-0.7, -0.42, 0.85], [-0.4, -0.58, 0.6], [0.88, -0.22, 1.05], [0.68, -0.5, 0.75], [1.02, -0.55, 0.7], [-1.02, -0.6, 0.7]]) for (let k = 0; k < 3; k++) { const t = new THREE.Mesh(new THREE.ConeGeometry((0.17 - k * 0.04) * s, 0.2 * s, 7), M(0x3f8a52, { flatShading: true })); t.position.set(a, (0.16 + k * 0.12) * s, b); fl.add(t); }
    for (const [a, b] of [[-0.6, 0.45], [0.65, 0.5]]) for (const [o, r] of [[-0.1, 0.07], [0, 0.1], [0.11, 0.07]]) sphere(g, r, M(0xfffdf6), a + o, b, -D + 0.16, 10);
  } else {
    slab(fl, [[-0.5, 0], [0.5, 0], [0.13, -D], [-0.13, -D]], 0.012, M(kind === 'rain' ? 0x4a5a78 : 0x7c6462), 0.02); for (let i = 0; i < 4; i++) box(fl, 0.035 - i * 0.006, 0.006, 0.07, M(0xf7e8c0), 0, 0.037, -0.22 - i * 0.13); for (let i = -3; i <= 3; i++) box(fl, 0.075, 0.006, 0.09, M(0xf4efe4), i * 0.13, 0.037, -0.07);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const h = 0.92 - i * 0.12 + R() * 0.12, w = 0.42 - i * 0.05, bx = s * (0.92 - i * 0.17), z = -0.17 - i * 0.2, col = kind === 'rain' ? [0x4f6284, 0x7d5560, 0x44597e][i] : [0xb5613f, 0xc97a4e, 0xa7553c][i]; box(fl, w, h, 0.2, M(col), bx, h / 2, z, 0.01); box(fl, w + 0.04, 0.035, 0.23, M(kind === 'rain' ? 0x33456a : 0x8b4431), bx, h, z);
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) box(fl, 0.065, 0.1, 0.01, R() < 0.62 ? glowM(0xffdf8e, 0.75) : M(0x34466a), bx + (b - 1) * 0.115, h - 0.16 - a * 0.2, z + 0.103); }
    for (const s of [-1, 1]) { rod(fl, [s * 0.58, 0, -0.1], [s * 0.58, 0.5, -0.1], 0.012, M(0x3a3f52), 6); rod(fl, [s * 0.58, 0.5, -0.1], [s * 0.47, 0.54, -0.1], 0.012, M(0x3a3f52), 6); sphere(fl, 0.035, glowM(0xffe6a8, 1.5), s * 0.46, 0.52, -0.1, 8); }
    if (kind === 'rain') { const m = new THREE.MeshBasicMaterial({ color: 0xcfe2ff, transparent: true, opacity: 0.6 }); for (let i = 0; i < 46; i++) { const a = (R() - 0.5) * 2.1, b = (R() - 0.35) * 1.0, z = -0.08 - R() * 0.5, o = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.11, 0.007), m); o.position.set(a, b, z); o.rotation.z = -0.18; g.add(o); } const r = makeCar('pony', 0xd8433b); r.scale.setScalar(0.055); r.position.set(0.14, 0.04, -0.33); fl.add(r); }
  }
  for (const s of [-1, 1]) { box(g, W + 0.26, 0.13, 0.13, cr, 0, s * (H / 2 + 0.05), 0.06, 0.02); box(g, 0.13, H + 0.2, 0.13, cr, s * (W / 2 + 0.05), 0, 0.06, 0.02); }
}
const NAMES = { rain: ['출근길', '비 오는 도심, 쉬움'], sunset: ['퇴근길', '노을 진 도시, 중간'], picnic: ['소풍길', '강과 산, 어려움'] };

export function buildRoom1({ front = false } = {}) {
  const g = new THREE.Group(), tick = [], cr = M(CREAM), wl = M(WALL), brass = M(0xc99a4b, { metalness: 0.45, roughness: 0.35 });
  // 바닥: 긴 나무판
  const R = seeded(911), wd = [M(0xa9683c), M(0xb27144), M(0xa06138), M(0xb87848)]; box(g, 12.7, 0.22, 8.5, M(0xd9cdb9), 0, -0.17, 0.1, 0.03);
  for (let r = 0; r < 15; r++) { let x = -6.2; const z = -3.86 + r * 0.56; while (x < 6.2) { const w = Math.min(6.2 - x, 1.6 + R() * 1.9); box(g, w - 0.012, 0.08, 0.548, wd[Math.floor(R() * 4)], x + w / 2, -0.04, z); x += w; } }
  // 뒷벽: 모형이 들어가는 구멍 3개를 비우고 쌓음
  const cx = [-3.55, 0, 3.55], hw = 1.18, y0 = 1.25, y1 = 2.75, B = group(g, 0, 0, Z0);
  box(B, 12.4, y0, 0.24, wl, 0, y0 / 2, -0.12); box(B, 12.4, HT - y1, 0.24, wl, 0, (HT + y1) / 2, -0.12);
  let px = -6.2; for (const c of [...cx, 99]) { const e = Math.min(6.2, c - hw); box(B, e - px, y1 - y0, 0.24, wl, (px + e) / 2, 2, -0.12); px = c + hw; }
  wainscot(B, -X, X); cornice(B, 12);
  for (const x of [-5.83, -1.775, 1.775, 5.83]) { box(B, 0.44, HT - 0.4, 0.16, cr, x, (HT - 0.4) / 2, 0.08, 0.02); box(B, 0.28, 1.9, 0.03, M(0xdccfbb), x, 2.1, 0.165, 0.01); box(B, 0.56, 0.24, 0.24, cr, x, 0.12, 0.12, 0.03); box(B, 0.54, 0.12, 0.23, cr, x, 1.0, 0.11, 0.03); box(B, 0.54, 0.1, 0.23, cr, x, HT - 0.55, 0.11, 0.03); }
  ['rain', 'sunset', 'picnic'].forEach((k, i) => { diorama(B, cx[i], k); spot(B, cx[i], 3.12, 0.02); box(B, 0.98, 0.3, 0.05, M(0xb98a5a), cx[i], 1.08, 0.12, 0.02); paper(B, 0.9, 0.23, cx[i], 1.08, 0.147, [[NAMES[k][0], 62, '#3a2c3f', TITLE, 700], [NAMES[k][1], 38, '#6b5a50', UI, 500]], { center: true, px: 512, y0: -18 }).position.y = 1.08; });
  // 왼쪽 벽: 아치 입구 + 인사말 액자
  const L = group(g, -X, 0, 0, Math.PI / 2), dz = 2.05; // 안쪽 x = −z 방향 (바라볼 때 오른쪽)
  box(L, 8.2 - 2.75 - 0, HT, 0.24, wl, (4.1 - dz + 0.8 - 0) / 2 + 0.0, HT / 2, -0.12).scale.x = (4.1 + dz - 0.78) / 5.45; L.children.at(-1).position.x = (4.1 - dz + 0.78) / 2; box(L, 4.1 - dz - 0.78, HT, 0.24, wl, -(4.1 + dz + 0.78) / 2, HT / 2, -0.12); box(L, 1.56, HT - 2.45, 0.24, wl, -dz, (HT + 2.45) / 2, -0.12);
  wainscot(L, -dz + 1.0, 4); wainscot(L, -4, -dz - 1.0); cornice(L, 8.1);
  for (const s of [-1, 1]) { box(L, 0.26, 2.45, 0.34, cr, -dz + s * 0.88, 1.22, 0.02, 0.03); box(L, 0.36, 0.2, 0.42, cr, -dz + s * 0.88, 0.1, 0.03, 0.03); box(L, 0.36, 0.12, 0.42, cr, -dz + s * 0.88, 2.42, 0.03, 0.03); }
  box(L, 2.2, 0.16, 0.42, cr, -dz, 2.54, 0.03, 0.03); const ar = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.3, 32, 1, false, -Math.PI / 2, Math.PI), cr); ar.rotation.x = -Math.PI / 2; ar.scale.set(1, 1, 0.62); ar.position.set(-dz, 2.6, 0.03); L.add(ar); const rg = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 24), M(0xd6cab7)); rg.position.set(-dz, 2.8, 0.19); L.add(rg);
  box(L, 1.5, 2.45, 0.02, M(0x35506f), -dz, 1.22, -0.7);
  const fr = group(L, 1.45, 2.05, 0.05); box(fr, 2.75, 1.86, 0.1, M(WOOD), 0, 0, 0, 0.03); box(fr, 2.58, 1.69, 0.1, M(0xb98a5a), 0, 0, 0.02, 0.02);
  paper(fr, 2.42, 1.53, 0, 0, 0.075, [['베타 테스트 날의 인사말', 34, '#a0652c'], ['부족한 게임인데도 쉬는 시간마다', 50, '#3a2c3f', TITLE, 700], ['즐겨 주셔서 감사합니다', 50, '#3a2c3f', TITLE, 700], ['교육받는 3개월 동안, 쉬는 시간이', 50, '#3a2c3f', TITLE, 700], ['좀 더 즐거워지도록 만들겠습니다', 50, '#3a2c3f', TITLE, 700], ['HINT 2조', 34, '#a0652c'], ['김창명 김홍기 박소희 신재현 정인채 홍의성', 36]], { y0: 30 });
  const pl = group(L, 1.45, 3.14, 0.04); cyl(pl, 0.1, 0.1, 0.05, brass, 0, 0, 0, 16).rotation.x = Math.PI / 2; tube(pl, [[0, 0, 0], [0, 0.1, 0.14], [0, 0.08, 0.3], [0, 0.02, 0.36]], 0.022, brass, 14); const ps = cyl(pl, 0.075, 0.075, 0.8, brass, 0, 0, 0.36, 16); ps.rotation.z = Math.PI / 2; box(pl, 0.72, 0.02, 0.08, glowM(0xfff0c8, 1.4), 0, -0.07, 0.36);
  // 오른쪽 벽: 밝은 문 + 책상
  const Q = group(g, X, 0, 0, -Math.PI / 2); // 안쪽 x = +z 방향
  box(Q, 4.1 + dz - 0.75, HT, 0.24, wl, (dz - 0.75 - 4.1) / 2, HT / 2, -0.12); box(Q, 4.1 - dz - 0.75, HT, 0.24, wl, (4.1 + dz + 0.75) / 2, HT / 2, -0.12); box(Q, 1.5, HT - 2.5, 0.24, wl, dz, (HT + 2.5) / 2, -0.12);
  wainscot(Q, -4, dz - 0.9); wainscot(Q, dz + 0.9, 4); cornice(Q, 8.1); for (const s of [-1, 1]) box(Q, 0.18, 2.6, 0.32, cr, dz + s * 0.82, 1.3, 0.01, 0.02); box(Q, 1.82, 0.18, 0.32, cr, dz, 2.56, 0.01, 0.02);
  box(Q, 1.5, 2.5, 0.02, glowM(0xffeec2, 0.95), dz, 1.25, -0.5); for (const s of [-1, 1]) box(Q, 0.02, 2.5, 0.5, glowM(0xffe3a6, 0.55), dz + s * 0.74, 1.25, -0.25);
  const nb = group(Q, 0.35, 2.05, 0.04); box(nb, 1.0, 1.36, 0.07, M(WOOD), 0, 0, 0, 0.02); paper(nb, 0.88, 1.24, 0, 0, 0.04, [['첫날의 크기', 46, '#a0652c'], ['파일 1개', 92, '#3a2c3f', UI, 700], ['모두 1,835줄', 50], ['', 16], ['8일 동안', 46, '#a0652c'], ['39번 올림', 92, '#3a2c3f', UI, 700]], { px: 512, y0: 14 });
  const desk = group(g, 5.2, 0, -1.75, -Math.PI / 2 + 0.12), dw = M(0xa9683c), dd = M(0x8f5530); // 첫 버전을 켜는 컴퓨터
  box(desk, 2.4, 0.09, 1.05, dw, 0, 0.93, 0, 0.03); for (const s of [-1, 1]) { box(desk, 0.62, 0.86, 0.92, dd, s * 0.84, 0.45, 0, 0.03); for (let i = 0; i < 3; i++) { box(desk, 0.52, 0.23, 0.04, dw, s * 0.84, 0.2 + i * 0.265, 0.47, 0.015); sphere(desk, 0.026, brass, s * 0.84, 0.2 + i * 0.265, 0.5, 8); } } box(desk, 1.1, 0.5, 0.04, dd, 0, 0.62, -0.42);
  const pc = group(desk, 0.1, 0.975, -0.12), bg = M(0xddd3bf), bk = M(0xc8bda8); box(pc, 1.02, 0.2, 0.7, bg, 0, 0.1, 0, 0.03); box(pc, 0.34, 0.03, 0.02, M(0x6f675b), 0.27, 0.12, 0.355); box(pc, 0.05, 0.03, 0.02, glowM(0x6be08a), -0.4, 0.1, 0.355);
  box(pc, 0.98, 0.8, 0.34, bg, 0, 0.64, 0.12, 0.05); box(pc, 0.78, 0.64, 0.4, bk, 0, 0.62, -0.18, 0.06); box(pc, 0.84, 0.62, 0.02, M(0x4a463f), 0, 0.67, 0.292, 0.01);
  const tex = new THREE.TextureLoader().load('/museum/until09-v1/play.jpg'); tex.colorSpace = THREE.SRGBColorSpace; const sc = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.55), new THREE.MeshBasicMaterial({ map: tex })); sc.position.set(0, 0.67, 0.306); pc.add(sc);
  const kb = group(desk, 0.0, 0.985, 0.36); kb.rotation.x = 0.06; box(kb, 0.86, 0.05, 0.26, bg, 0, 0.02, 0, 0.02); for (let a = 0; a < 4; a++) for (let b = 0; b < 12; b++) box(kb, 0.052, 0.025, 0.045, b % 11 ? M(0xf3ecdd) : bk, -0.36 + b * 0.0655, 0.055, -0.08 + a * 0.054);
  const dl = group(desk, -0.92, 0.975, -0.2), gm = M(0x7e828a, { metalness: 0.3 }); cyl(dl, 0.15, 0.17, 0.05, gm, 0, 0.025, 0, 20); rod(dl, [0, 0.04, 0], [-0.1, 0.42, 0], 0.02, gm); rod(dl, [-0.1, 0.42, 0], [0.16, 0.72, 0.06], 0.02, gm); const dh = group(dl, 0.22, 0.69, 0.08); dh.rotation.z = 0.7; cyl(dh, 0.06, 0.16, 0.2, gm, 0, 0, 0, 18); sphere(dh, 0.09, glowM(0xffedb8, 1.5), 0, -0.09, 0, 12);
  box(desk, 0.36, 0.05, 0.27, M(0xb9622f), 0.86, 1.0, 0.28, 0.01).rotation.y = 0.2; cyl(desk, 0.07, 0.06, 0.18, M(0x8f5530), 1.0, 1.06, -0.25, 14); for (const [a, c] of [[-0.03, 0xe0453a], [0.02, 0xf3c64b], [0.04, 0x2c6cb0]]) rod(desk, [1.0 + a, 1.1, -0.25], [1.0 + a * 2.4, 1.36, -0.25 + a], 0.012, M(c), 6);
  const ch = group(desk, 0.05, 0, 1.05, 0.25); box(ch, 0.56, 0.07, 0.54, dw, 0, 0.52, 0, 0.03); for (const a of [-0.23, 0.23]) for (const b of [-0.22, 0.22]) box(ch, 0.065, b > 0 ? 1.18 : 0.52, 0.065, dd, a, b > 0 ? 0.59 : 0.26, b, 0.015); for (const y of [0.78, 0.95, 1.12]) box(ch, 0.46, 0.09, 0.04, dw, 0, y, 0.22, 0.015);
  // 앞벽 (걸어 다닐 때만 — 카메라가 밖에 있으면 안 그림)
  const F = front ? group(g, 0, 0, Z1, Math.PI) : null; if (F) { box(F, 12.4, HT, 0.24, wl, 0, HT / 2, -0.12); wainscot(F, -X, X); cornice(F, 12); }
  // 바닥 도로: 입구 → 첫 차 → 다음 방 (살짝 굽음) + 날짜 판
  const road = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), N = 40, edge = (o0) => Array.from({ length: N + 1 }, (_, i) => { const p = c.getPointAt(i / N), t = c.getTangentAt(i / N); return [p.x - t.z * o0, p.z + t.x * o0]; }), strip = (a, b, m, y) => slab(g, [...edge(a), ...edge(b).reverse()], 0.02, m, y); strip(-0.66, 0.66, M(0x5a5a62), 0.005); for (const s of [-1, 1]) strip(s * 0.54, s * 0.59, M(0xf1ebdf), 0.012); const n = Math.floor(c.getLength() / 0.75); for (let i = 0; i < n; i++) { const p = c.getPointAt((i + 0.5) / n), t = c.getTangentAt((i + 0.5) / n), d = box(g, 0.36, 0.02, 0.055, M(0xf3c64b), p.x, 0.028, p.z); d.rotation.y = -Math.atan2(t.z, t.x); } };
  road([[-6.6, 2.05], [-4.8, 2.05], [-3.2, 1.7], [-1.2, 1.25]]); road([[1.2, 1.25], [3.2, 1.7], [4.8, 2.05], [6.5, 2.05]]);
  [['11.03', '첫날'], ['11.05', '정식 출시'], ['11.07', '반려동물, 무한모드'], ['11.08', '카톡 도전장'], ['11.10', '은행나무 길']].forEach(([d, t], i) => { const q = group(g, -4.7 + i * 2.35, 0.0, 3.42); q.rotation.x = 0; box(q, 1.9, 0.05, 0.72, brass, 0, 0.02, 0, 0.02); const b = paper(q, 1.8, 0.62, 0, 0.05, 0, [[d, 84, '#3a2c3f', UI, 700], [t, 42, '#6b5a50']], { center: true, px: 512, y0: -34, bg: '#f3e2bd' }); b.rotation.x = -Math.PI / 2; });
  // 가운데: 도는 받침 + 첫 차 + 줄 울타리
  const T = group(g, 0, 0, 0.35), dk = M(0x55555c); cyl(T, 2.12, 2.2, 0.14, dk, 0, 0.07, 0, 64); cyl(T, 2.06, 2.06, 0.05, glowM(0x5ff09a, 1.1), 0, 0.165, 0, 64); cyl(T, 1.98, 2.02, 0.16, dk, 0, 0.26, 0, 64);
  const rn = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.035, 8, 72), glowM(0x5ff09a, 1.2)); rn.rotation.x = Math.PI / 2; rn.position.y = 0.345; T.add(rn);
  const spin = group(T, 0, 0.34, 0), car = makeCar('roadster', 0xd97706); /* 그때 게임의 진짜 첫 차 (12/26 사용자 확정) */ car.scale.setScalar(0.72); spin.add(car); tick.push((t) => { spin.rotation.y = 2.35 + Math.sin(t * 0.16) * 0.7; });
  const gp = M(0x6f7078, { metalness: 0.25 }), stand = (x, z) => { const q = group(g, x, 0, z); cyl(q, 0.17, 0.2, 0.06, gp, 0, 0.03, 0, 20); cyl(q, 0.045, 0.045, 0.86, gp, 0, 0.46, 0, 12); cyl(q, 0.065, 0.065, 0.06, gp, 0, 0.84, 0, 14); sphere(q, 0.07, gp, 0, 0.93, 0, 12); }, rope = (a, b) => tube(g, [0, 0.25, 0.5, 0.75, 1].map((k) => [a[0] + (b[0] - a[0]) * k, 0.84 - 1.0 * k * (1 - k), a[1] + (b[1] - a[1]) * k]), 0.035, M(0xb8482f), 20);
  const S = [[-1.25, 2.72], [-2.45, 1.95], [-2.55, -0.55], [-1.35, -1.55], [1.35, -1.55], [2.55, -0.55], [2.45, 1.95], [1.25, 2.72]]; for (const s of S) stand(...s); for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7]]) rope(S[a], S[b]);
  // 방 이름 (열린 천장 위 뒷벽 턱에 세움)
  if (!front) { const nm = group(g, 0, HT + 0.42, Z0 + 0.02); box(nm, 4.3, 0.78, 0.12, M(WOOD), 0, 0, 0, 0.04); paper(nm, 4.14, 0.64, 0, 0, 0.065, [['첫 번째 방, 09시의 시작', 98, '#fff3dc', TITLE, 700]], { center: true, y0: -36, bg: '#35506f' }); } // 걸어 다닐 때는 화면 왼쪽 위에 방 이름이 있어 뺌
  // 등 (이 방만의 따뜻한 빛)
  for (const x of cx) { const s = new THREE.SpotLight(0xffe2b0, 14, 6, 0.62, 0.7, 1.6); s.position.set(x, 3.5, Z0 + 1.7); s.target.position.set(x, 1.9, Z0 - 0.3); g.add(s, s.target); }
  for (const [x, y, z, i] of [[4.9, 1.75, -2.4, 3], [5.4, 1.4, 2.05, 5], [-5.3, 2.7, -1.45, 3]]) { const p = new THREE.PointLight(0xffd79a, i, 4.5, 1.8); p.position.set(x, y, z); g.add(p); }
  bakeWithMoving(g, new Set([spin, desk, B, L, Q, F].filter(Boolean))); // 도는 받침·누르는 책상은 자기 안에서만 합침
  return { group: g, tick: (t) => tick.forEach((f) => f(t)), clicks: desk, walls: [[B, 0, Z0, 0, 1], [L, -X, 0, 1, 0], [Q, X, 0, -1, 0], ...(F ? [[F, 0, Z1, 0, -1]] : [])] }; // walls = [묶음, 벽 위의 점 x·z, 안쪽 방향 x·z]
}
