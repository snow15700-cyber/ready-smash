// 🏛️ 역사관 2번 방 '탁구의 시작' (11/16~11/24) — 목표 그림 ref/museum/6-room2.jpg
import * as THREE from 'three';
import { papers } from './papers.js';
import { M, box, cyl, sphere, group, rod, tube, slab, board, canvasTex, seeded } from './kit.js';
import { applyLook } from '../../items.js';
import { AI_LOOK } from '../../match.js';
import { makeCharacter } from '../../scene.js';
import { makeTable } from '../../tables.js';
import { X, Z1, CX, UI, WOOD, TITLE, paper, spot, tile, planks, bayBack, leftWall, rightWall, frontWall, deskPC, fence, rep, glassCase, picLamp, peg, nameSign, beams, warm, finish, PC, PC_BLOCK, CASE, LOOK, DOOR_IN, DOOR_NEXT } from './shell.js';

export const ROOM2 = {
  title: '두 번째 방, 탁구의 시작', half: [X, Z1], blocks: [{ x: 0, z: 0.35, r: 2.75 }, ...PC_BLOCK],
  spots: [
    PC('smash', '첫날의 탁구 켜기'),
    CASE('wall', 0, '혼자 벽치기', '첫날에는 초록 벽에 공을 치면서 혼자 연습했어요.'),
    CASE('duel', 1, '친구와 한 판', '첫날부터 방을 만들어 친구와 1대1로 칠 수 있었어요.'),
    CASE('kim', 2, '탁구왕 김제빵', '같은 날 벽 대신 공을 받아 줄 상대로 왔어요. 요리사 모자는 일주일 뒤에 썼어요.'),
    LOOK('code', [-4.8, -1.35], 1.1, [-5.9, 1.6, -1.35], [[-3.0, 2.05, -1.35], [-6, 1.9, -1.35]], [-6, -5.8, 1.1, 3.1, -2.3, -0.4], '방 코드', '광장이 없던 때에는 네 글자 코드를 불러 줘야 만날 수 있었어요.'),
    LOOK('doll', [0, 3.55], 1.3, [0, 1.55, 1.4], [[0.5, 2.0, 5.2], [0, 0.95, 0.35]], [-1.7, 1.7, 0.3, 1.7, -1.1, 1.8], '얼굴 없는 나무 인형', '첫날의 우리 모습이에요. 몸 꾸미기는 다음 날인 11월 17일에 나왔어요.'),
    DOOR_NEXT('next', '세 번째 방으로'), DOOR_IN('prev', '첫 번째 방으로'),
  ],
};
let brickT = null;
const brick = () => (brickT ||= rep(canvasTex(512, 512, (c) => { // 벽돌 (한 장 = 1.6m, 8줄)
  const R = seeded(31), H = 64, W = 128; c.fillStyle = '#c99a83'; c.fillRect(0, 0, 512, 512); for (let r = 0; r < 8; r++) for (let i = -1; i < 5; i++) { const k = R(), x = i * W + (r % 2 ? 64 : 0); if (x >= 512) continue; const col = `hsl(${8 + k * 7} ${44 + k * 8}% ${46 + k * 11}%)`; for (const dx of [0, 512]) { c.fillStyle = col; c.beginPath(); c.roundRect(x + dx + 3, r * H + 3, W - 6, H - 6, 5); c.fill(); c.fillStyle = '#ffffff18'; c.fillRect(x + dx + 6, r * H + 5, W - 12, 6); } }
})));
function curtain(B, x, W) { // 무대 커튼: 뒤 주름 + 양옆 묶은 자락 + 위 물결
  const red = M(0xa62330, { roughness: 0.9 }), dk = M(0x8c1a28, { roughness: 0.9 }), z = -0.62, n = Math.round(W / 0.145);
  for (let i = 0; i < n; i++) { const o = cyl(B, 0.085, 0.085, 2.2, i % 2 ? dk : red, x - W / 2 + (i + 0.5) * (W / n), 2.18, z, 7); o.scale.z = 0.7; }
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const top = x + s * (W / 2 - 0.1 - i * 0.16), tie = x + s * (W / 2 - 0.08 - i * 0.045), y = 1.85; tube(B, [[top, 3.2, z + 0.2], [top + s * 0.05, 2.6, z + 0.22], [tie, y, z + 0.24], [x + s * (W / 2 - 0.05 - i * 0.075), 1.12, z + 0.24]], 0.085, i % 2 ? dk : red, 9); }
  for (const s of [-1, 1]) box(B, 0.3, 0.07, 0.22, M(0xc99a4b, { metalness: 0.4 }), x + s * (W / 2 - 0.15), 1.86, z + 0.26, 0.02);
  for (let k = 0; k < 2; k++) for (let i = 0; i < 5; i++) { const a = x - W / 2 + k * W / 2, b = a + W / 2, d = 0.2 + i * 0.085; tube(B, [[a, 3.36, z + 0.3], [a + W * 0.13, 3.36 - d * 0.78, z + 0.33 + i * 0.012], [(a + b) / 2, 3.36 - d, z + 0.34 + i * 0.012], [b - W * 0.13, 3.36 - d * 0.78, z + 0.33 + i * 0.012], [b, 3.36, z + 0.3]], 0.075, i % 2 ? dk : red, 11); }
}
const court = (g, s) => { // 바닥 흰 줄 (반코트)
  const w = M(0xfaf5ea), y = 0.003, arc = (x, z, r, a0, a1, t = 0.05) => { const o = new THREE.Mesh(new THREE.RingGeometry(r - t / 2, r + t / 2, 48, 1, a0, a1 - a0).rotateX(-Math.PI / 2), w); o.position.set(x, y + 0.004, z); o.receiveShadow = true; g.add(o); }, line = (x0, z0, x1, z1) => { const o = box(g, Math.abs(x1 - x0) + 0.05, 0.006, Math.abs(z1 - z0) + 0.05, w, (x0 + x1) / 2, y, (z0 + z1) / 2); o.castShadow = false; };
  const e = s * 5.35, H = Math.PI / 2, q = s < 0 ? -H : H; line(e, -2.9, e, 3.35); arc(e, 0.3, 2.35, q, q + Math.PI); line(e, -0.55, e - s * 1.55, -0.55); line(e, 1.15, e - s * 1.55, 1.15); line(e - s * 1.55, -0.55, e - s * 1.55, 1.15); for (let i = 0; i < 9; i++) arc(e - s * 1.55, 0.3, 0.62, i * 0.7, i * 0.7 + 0.42);
};
function miniTable(p, y, s) { const g = group(p, 0, y, 0); g.scale.setScalar(s); box(g, 2.74, 0.06, 1.52, M(0x2a63b8), 0, 0.76, 0, 0.01); const w = M(0xfaf7ee); for (const z of [-0.75, 0, 0.75]) box(g, 2.74, 0.01, z ? 0.04 : 0.02, w, 0, 0.793, z); for (const x of [-1.35, 1.35]) box(g, 0.04, 0.01, 1.52, w, x, 0.793, 0); box(g, 0.03, 0.16, 1.7, M(0xdfe4ea), 0, 0.86, 0); for (const x of [-0.95, 0.95]) for (const z of [-0.6, 0.6]) box(g, 0.07, 0.74, 0.07, M(0x6f7683), x, 0.37, z); }

export function buildRoom2({ front = false } = {}) {
  const g = new THREE.Group(), tick = [], wl = M(0xffffff, { map: brick(), roughness: 0.9 }), cr = M(0xe9dfcf);
  planks(g, [0xd89a55, 0xdfa561, 0xd2924e, 0xe3ad6b], { seed: 416, back: 0.75, step: 0.4 }); court(g, -1); court(g, 1);
  const B = bayBack(g, M(0x7d1826)); CX.forEach((x, i) => { curtain(B, (i - 1) * 3.8, i === 1 ? 3.45 : 3.95); }); for (const x of CX) { spot(B, x, 3.02, -0.24); }
  // 유리 상자 3개
  const fl = (c, w = 1.62, d = 0.54) => box(c, w, 0.03, d, M(0xd89a55), 0, 0.015, 0), line = (c, a, b, h) => tube(c, [a, [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + h, 0], b], 0.006, M(0xfff3d8), 12);
  let c = glassCase(B, CX[0], '혼자 벽치기'); fl(c); box(c, 1.1, 0.78, 0.05, M(0x3f7d4d), 0.22, 0.42, -0.2, 0.01); box(c, 1.1, 0.03, 0.055, cr, 0.22, 0.4, -0.195); peg(c, -0.45, 0.03, 0.08, 0.5, -1.35, 0xf6f5f1, 0xd8343c); sphere(c, 0.045, M(0xf08a2c), 0.18, 0.72, 0, 12); line(c, [-0.22, 0.48, 0.06], [0.18, 0.72, 0], 0.03); for (const z of [-0.12, 0.2]) box(c, 1.5, 0.006, 0.02, M(0xfaf5ea), 0, 0.033, z);
  c = glassCase(B, CX[1], '친구와 한 판', { w: 1.95 }); fl(c, 1.87); miniTable(c, 0.03, 0.34); peg(c, -0.72, 0.03, 0, 0.5, -Math.PI / 2, 0xf6f5f1, 0xd8343c); peg(c, 0.72, 0.03, 0, 0.5, Math.PI / 2, 0xf6f5f1, 0x2c6cb0); sphere(c, 0.035, M(0xf08a2c), 0.1, 0.62, 0, 10);
  c = glassCase(B, CX[2], '김제빵'); fl(c); const kim = makeCharacter('#e0333c'); kim.setTag?.(null); applyLook(kim, AI_LOOK); kim.group.scale.setScalar(0.72); kim.group.position.set(0, 0.03, -0.02); kim.group.rotation.y = Math.PI + 0.15; c.add(kim.group);
  // 왼쪽: 방 코드 액자
  const L = leftWall(g, wl, { lit: 1 }), fr = group(L, 1.35, 2.05, 0.05); box(fr, 1.72, 1.72, 0.1, M(WOOD), 0, 0, 0, 0.03); box(fr, 1.54, 1.54, 0.1, M(0xb98a5a), 0, 0, 0.02, 0.02);
  [...'PNG8'].forEach((ch, i) => { const x = (i % 2 ? 1 : -1) * 0.36, y = (i < 2 ? 1 : -1) * 0.36; box(fr, 0.62, 0.62, 0.09, cr, x, y, 0.075, 0.04); board(fr, 0.5, 0.5, x, y, 0.124, (q, W, H) => { q.fillStyle = '#e9dfcf'; q.fillRect(0, 0, W, H); q.fillStyle = '#7a3b34'; q.font = `800 ${H * 0.78}px ${UI}`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(ch, W / 2, H * 0.54); }, { px: 256 }); }); picLamp(L, 1.35, 3.08);
  const Q = rightWall(g, wl), desk = deskPC(g, '/museum/smash-v1/play.jpg'), F = front ? frontWall(g, wl) : null; for (const w of [L, Q, F]) w?.children.forEach((o) => { if (o.material === wl) tile(o, 1.6); });
  // 가운데: 둥근 나무 단 + 탁구대 + 나무 인형 둘
  const T = group(g, 0, 0, 0.35); cyl(T, 2.3, 2.36, 0.14, cr, 0, 0.07, 0, 64); cyl(T, 2.12, 2.18, 0.16, cr, 0, 0.21, 0, 64); cyl(T, 1.98, 1.98, 0.02, M(0xe0a864), 0, 0.295, 0, 64); const rg = new THREE.Mesh(new THREE.RingGeometry(1.82, 1.87, 64).rotateX(-Math.PI / 2), M(0xfaf5ea)); rg.position.y = 0.309; T.add(rg);
  const play = group(T, 0, 0.3, 0, -1.12), tb = makeTable('blue'); tb.scale.setScalar(0.72); play.add(tb);
  for (const s of [-1, 1]) { peg(play, s * 0.05, 0, s * 1.34, 0.98, s > 0 ? 0 : Math.PI, 0xf6f5f1, s > 0 ? 0xe0333c : 0x2c6cb0); }
  const ball = sphere(play, 0.055, M(0xf08a2c), 0, 1.02, -0.45, 14); tube(play, [[0, 0.8, 0.5], [0, 1.02, 0.1], [0, 1.02, -0.45]], 0.008, M(0xfff3d8), 14); tick.push((t) => { ball.position.y = 1.02 + Math.sin(t * 1.6) * 0.015; });
  const S = [[-1.25, 2.72], [-2.45, 1.95], [-2.55, -0.55], [-1.35, -1.55], [1.35, -1.55], [2.55, -0.55], [2.45, 1.95], [1.25, 2.72], [0, -1.95]]; fence(g, S, [[0, 1], [2, 3], [3, 8], [8, 4], [4, 5], [6, 7]]);
  if (!front) nameSign(g, ROOM2.title);
  beams(g, CX, 1.6, 16, -0.3); warm(g, [[4.9, 1.75, -2.4, 3], [5.4, 1.4, 2.05, 5], [-5.3, 2.7, -1.35, 3]]);
  papers(g, 2); return finish(g, { B, L, Q, F, desk, moved: [ball], tick });
}
