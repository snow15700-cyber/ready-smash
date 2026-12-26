// 🏛️ 역사관 1번 방 '09시의 시작' (11/3~11/10) — 목표 그림 ref/museum/5-room1.jpg (docs/dev/museum.md 5장)
// 방 12 × 8m, 앞(+z)과 천장은 열어 둠. 왼쪽 아치 = 입구 · 오른쪽 밝은 문 = 다음 방
import * as THREE from 'three';
import { papers } from './papers.js';
import { M, box, cyl, sphere, group, rod, slab, board, seeded } from './kit.js';
import { CREAM, WOOD, X, Z0, Z1, HT, UI, TITLE, glowM, paper, wainscot, cornice, spot, leftWall, rightWall, frontWall, deskPC, fence, picLamp, nameSign, beams, warm, finish, PC, PC_BLOCK } from './shell.js';
import { makeCar } from '../../arena-cars.js';

const WALL = 0x48688c;
// 걷기 막기 · 들어오는 곳 · 가까이 보는 전시물 (at = 서는 곳, r = 이 안이면 E, cam = 카메라 [자리, 보는 곳], hit = 누르는 상자 [x0,x1,y0,y1,z0,z1])
export const ROOM1 = {
  title: '첫 번째 방, 09시의 시작', half: [X, Z1], blocks: [{ x: 0, z: 0.35, r: 2.75 }, ...PC_BLOCK],
  spots: [
    PC('until09', '첫날의 09시 켜기'),
    { id: 'letter', act: '가까이 보기', at: [-4.7, -1.45], r: 1.15, pin: [-5.9, 1.6, -1.45], cam: [[-2.7, 2.0, -1.45], [-6, 1.72, -1.45]], hit: [-6, -5.8, 1.1, 3.1, -2.9, 0], t: '베타 테스트 날의 인사말', d: '게임을 처음 나눠 줄 때 만든 사람들이 함께 적은 글이에요.' },
    { id: 'rain', act: '가까이 보기', at: [-3.55, -3.0], r: 0.95, pin: [-3.55, 1.35, -3.9], cam: [[-3.55, 1.85, -1.05], [-3.55, 1.5, -4.2]], hit: [-4.8, -2.3, 0.9, 2.8, -4.1, -3.8], t: '출근길', d: '비 오는 도심을 달리는 첫 번째 코스예요. 셋 중에 가장 쉬워요.' },
    { id: 'sunset', act: '가까이 보기', at: [0, -3.2], r: 0.95, pin: [0, 1.35, -3.9], cam: [[0, 1.85, -1.05], [0, 1.5, -4.2]], hit: [-1.25, 1.25, 0.9, 2.8, -4.1, -3.8], t: '퇴근길', d: '노을 진 도시를 달리는 두 번째 코스예요.' },
    { id: 'picnic', act: '가까이 보기', at: [3.55, -3.35], r: 0.8, pin: [3.55, 1.35, -3.9], cam: [[3.55, 1.85, -1.05], [3.55, 1.5, -4.2]], hit: [2.3, 4.8, 0.9, 2.8, -4.1, -3.8], t: '소풍길', d: '강과 산을 따라가는 세 번째 코스예요. 셋 중에 가장 어려워요.' },
    { id: 'size', act: '가까이 보기', at: [4.25, 0.45], r: 0.6, pin: [5.9, 1.6, 0.35], cam: [[3.7, 2.0, 0.35], [6, 1.75, 0.35]], hit: [5.8, 6, 1.3, 2.8, -0.2, 0.9], t: '첫날의 크기', d: '파일 하나로 시작해서, 8일 동안 34번 고쳐 올렸어요.' },
    { id: 'car', act: '가까이 보기', at: [0, 3.55], r: 1.3, pin: [0, 1.5, 1.6], cam: [[0.4, 2.0, 5.3], [0, 0.95, 0.35]], hit: [-1.3, 1.3, 0.3, 1.6, -0.9, 1.6], t: '그때 그 차', d: '첫날의 09시에서 달리던 차예요.' },
    { id: 'next', act: '두 번째 방으로', at: [5.2, 2.05], r: 0.95, pin: [5.9, 2.35, 2.05], hit: [5.8, 6.2, 0, 2.6, 1.3, 2.8] },
    { id: 'out', act: '광장으로 나가기', at: [-5.2, 2.05], r: 0.95, pin: [-5.9, 2.35, 2.05], hit: [-6.2, -5.8, 0, 2.6, 1.3, 2.8] },
  ],
};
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
  const L = leftWall(g, wl);
  const fr = group(L, 1.45, 2.05, 0.05); box(fr, 2.75, 1.86, 0.1, M(WOOD), 0, 0, 0, 0.03); box(fr, 2.58, 1.69, 0.1, M(0xb98a5a), 0, 0, 0.02, 0.02);
  paper(fr, 2.42, 1.53, 0, 0, 0.075, [['베타 테스트 날의 인사말', 34, '#a0652c'], ['부족한 게임인데도 쉬는 시간마다', 50, '#3a2c3f', TITLE, 700], ['즐겨 주셔서 감사합니다', 50, '#3a2c3f', TITLE, 700], ['교육받는 3개월 동안, 쉬는 시간이', 50, '#3a2c3f', TITLE, 700], ['좀 더 즐거워지도록 만들겠습니다', 50, '#3a2c3f', TITLE, 700], ['HINT 2조', 34, '#a0652c'], ['김창명 김홍기 박소희 신재현 정인채 홍의성', 36]], { y0: 30 });
  picLamp(L, 1.45, 3.14);
  // 오른쪽 벽: 밝은 문 + 책상
  const Q = rightWall(g, wl);
  const nb = group(Q, 0.35, 2.05, 0.04); box(nb, 1.0, 1.36, 0.07, M(WOOD), 0, 0, 0, 0.02); paper(nb, 0.88, 1.24, 0, 0, 0.04, [['첫날의 크기', 46, '#a0652c'], ['파일 1개', 92, '#3a2c3f', UI, 700], ['모두 1,835줄', 50], ['', 16], ['8일 동안', 46, '#a0652c'], ['34번 올림', 92, '#3a2c3f', UI, 700]], { px: 512, y0: 14 });
  const desk = deskPC(g, '/museum/until09-v1/play.jpg');
  const F = front ? frontWall(g, wl) : null;
  // 바닥 도로: 입구 → 첫 차 → 다음 방 (살짝 굽음) + 날짜 판
  const road = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), N = 40, edge = (o0) => Array.from({ length: N + 1 }, (_, i) => { const p = c.getPointAt(i / N), t = c.getTangentAt(i / N); return [p.x - t.z * o0, p.z + t.x * o0]; }), strip = (a, b, m, y) => slab(g, [...edge(a), ...edge(b).reverse()], 0.02, m, y); strip(-0.66, 0.66, M(0x5a5a62), 0.005); for (const s of [-1, 1]) strip(s * 0.54, s * 0.59, M(0xf1ebdf), 0.012); const n = Math.floor(c.getLength() / 0.75); for (let i = 0; i < n; i++) { const p = c.getPointAt((i + 0.5) / n), t = c.getTangentAt((i + 0.5) / n), d = box(g, 0.36, 0.02, 0.055, M(0xf3c64b), p.x, 0.028, p.z); d.rotation.y = -Math.atan2(t.z, t.x); } };
  road([[-6.6, 2.05], [-4.8, 2.05], [-3.2, 1.7], [-1.2, 1.25]]); road([[1.2, 1.25], [3.2, 1.7], [4.8, 2.05], [6.5, 2.05]]);
  [['11.03', '첫날'], ['11.05', '정식 출시'], ['11.07', '반려동물, 무한모드'], ['11.08', '카톡 도전장'], ['11.10', '은행나무 길']].forEach(([d, t], i) => { const q = group(g, -4.7 + i * 2.35, 0.0, 3.42); q.rotation.x = 0; box(q, 1.9, 0.05, 0.72, brass, 0, 0.02, 0, 0.02); const b = paper(q, 1.8, 0.62, 0, 0.05, 0, [[d, 84, '#3a2c3f', UI, 700], [t, 42, '#6b5a50']], { center: true, px: 512, y0: -34, bg: '#f3e2bd' }); b.rotation.x = -Math.PI / 2; });
  // 가운데: 도는 받침 + 첫 차 + 줄 울타리
  const T = group(g, 0, 0, 0.35), dk = M(0x55555c); cyl(T, 2.12, 2.2, 0.14, dk, 0, 0.07, 0, 64); cyl(T, 2.06, 2.06, 0.05, glowM(0x5ff09a, 1.1), 0, 0.165, 0, 64); cyl(T, 1.98, 2.02, 0.16, dk, 0, 0.26, 0, 64);
  const rn = new THREE.Mesh(new THREE.TorusGeometry(1.8, 0.035, 8, 72), glowM(0x5ff09a, 1.2)); rn.rotation.x = Math.PI / 2; rn.position.y = 0.345; T.add(rn);
  const spin = group(T, 0, 0.34, 0), car = makeCar('roadster', 0xd97706); /* 그때 게임의 진짜 첫 차 (12/26 사용자 확정) */ car.scale.setScalar(0.72); spin.add(car); tick.push((t) => { spin.rotation.y = 2.35 + Math.sin(t * 0.16) * 0.7; });
  const S = [[-1.25, 2.72], [-2.45, 1.95], [-2.55, -0.55], [-1.35, -1.55], [1.35, -1.55], [2.55, -0.55], [2.45, 1.95], [1.25, 2.72]]; fence(g, S, [[0, 1], [2, 3], [4, 5], [6, 7]]);
  // 방 이름 (열린 천장 위 뒷벽 턱에 세움)
  if (!front) nameSign(g, ROOM1.title); // 걸어 다닐 때는 화면 왼쪽 위에 방 이름이 있어 뺌
  // 등 (이 방만의 따뜻한 빛)
  beams(g, cx, 1.9); warm(g, [[4.9, 1.75, -2.4, 3], [5.4, 1.4, 2.05, 5], [-5.3, 2.7, -1.45, 3]]);
  papers(g, 1); return finish(g, { B, L, Q, F, desk, moved: [spin], tick }); // 도는 받침·누르는 책상은 자기 안에서만 합침
}
