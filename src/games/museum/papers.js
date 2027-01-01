// 📄 방마다 문 옆에 쌓인 종이 = 그때까지 쓴 코드, 옆 바구니의 구긴 종이 = 지우거나 고쳐 쓴 줄 (docs/dev/museum.md 5장)
// 숫자는 scripts/museum-count.cjs로 셈(방의 마지막 날 기준). 종이 한 장 = 50줄, 두께 0.1mm를 모든 방에서 똑같이 3배로 키움. 구긴 종이 1개 = 1,000줄. 계속 쌓여도 방을 넘지 않게 더미는 2.4m(40만 줄), 구긴 종이는 150개까지만(숫자는 계속 오름)
import * as THREE from 'three';
import { M, box, cyl, group, board, seeded } from './kit.js';
import { LOOK, UI, WOOD, tag } from './shell.js';

const n = (v) => v.toLocaleString('ko-KR'), sheets = (v) => Math.ceil(v / 50), high = (v) => Math.min(2.4, sheets(v) * 0.0003), page = (v) => `종이로 뽑으면 ${n(sheets(v))}장이에요.`;
// lines 코드 줄 · cut 지우거나 고쳐 쓴 줄 · more/less = 설명. 6번 방은 게임을 만들 때마다 저절로 다시 셈
const NOW = __MUSEUM_WORK__, ONE_IN = ['두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'][Math.min(10, Math.max(2, Math.round((NOW.lines + NOW.cut) / NOW.cut))) - 2];
export const WORK = {
  1: { lines: 6757, cut: 5716, more: '첫날 1,835줄에서 일주일 만에 이만큼 자랐어요.', less: '길어진 파일 하나를 11월 8일에 23개로 나눴어요. 게임은 그대로 두고 고치기 쉽게 만든 날이에요.' },
  2: { lines: 28706, cut: 8995, more: '대화를 60번 넘게 나누며 212번 고쳐 올렸어요.', less: '화면이 버벅여서, 따로 그리던 물건을 묶어 그리는 횟수를 많게는 4분의 1로 줄였어요.' },
  3: { lines: 58878, cut: 9273, more: '대화를 114번 넘게 나누며 445번 고쳐 올렸어요.', less: '꾸민 사람이 모이면 느려져서, 아이템 110개의 조각을 2,042개에서 1,416개로 합쳤어요.' },
  4: { lines: 127074, cut: 28716, more: '대화를 173번 넘게 나누며 1,041번 고쳐 올렸어요.', less: '안 쓰는 파일 45개를 버리고, 광장을 처음 둘러볼 때 멈칫하던 시간도 3분의 1로 줄였어요.' },
  5: { ideas: 170 },
  6: { lines: NOW.lines, cut: NOW.cut, more: `${n(NOW.days)}일 동안 ${n(NOW.push)}번, 가장 바쁜 날에는 하루에 ${n(NOW.top[1])}번 고쳐 올렸어요.`, less: `${ONE_IN} 줄을 쓰면 한 줄은 지우거나 고쳐 썼어요. 커지는 만큼 덜어 내고 정리했어요.` },
};
// 자리: 오른쪽 문 옆 앞 모서리. 1번 방은 앞바닥에 날짜 판이 있어서 '첫날의 크기' 액자 아래 벽 (p 더미 · b 바구니 · at 서는 곳 · cam 카메라 · ry 더미 방향 · sg 팻말 [x, z, 방향])
const POS = { p: [5.38, 3.42], b: [4.55, 3.56], atP: [5.3, 2.78], atB: [4.35, 2.95], camP: [4.2, 1.45], camB: [3.75, 1.75], ry: -0.32, sg: [5.02, 2.98, -2.6] }, POS1 = { p: [5.58, 0.86], b: [5.62, 0.1], atP: [4.95, 1.0], atB: [4.98, 0.0], camP: [3.7, 1.5], camB: [3.7, -0.35], ry: 0.12, sg: [5.13, 0.66, -1.75] }, pos = (k) => (k === 1 ? POS1 : POS);
export const paperBlocks = (k) => { const { p, b } = pos(k); return [{ x: b[0], z: b[1], r: 0.3 }, ...(WORK[k].lines ? [{ x0: p[0] - 0.4, x1: 6, z0: p[1] - 0.4, z1: p[1] + (k === 1 ? 0.4 : 0.6) }] : [])]; };
export function paperSpots(k) {
  const w = WORK[k], { p, b, atP, atB, camP, camB } = pos(k), hi = w.lines ? 0.09 + high(w.lines) : 0, bin = (t, d) => LOOK('cut', atB, 0.5, [b[0], 0.9, b[1]], [[camB[0], 1.4, camB[1]], [b[0], 0.02, b[1]]], [b[0] - 0.3, b[0] + 0.3, 0, 0.6, b[1] - 0.3, b[1] + 0.3], t, d);
  if (!w.lines) return [bin(`안 하기로 한 것 ${w.ideas}가지`, `그려 보거나 만들어 보고 접은 생각이에요. 문서에 적어 둔 것만 ${w.ideas}가지가 넘어요.`)];
  return [LOOK('paper', atP, 0.45, [p[0], hi + 0.5, p[1]], [[camP[0], 1.3 + hi * 0.4, camP[1]], [p[0], hi * 0.45 - 0.1, p[1]]], [p[0] - 0.35, p[0] + 0.35, 0, hi + 0.2, p[1] - 0.4, p[1] + 0.4], `${n(w.lines)}줄`, `${page(w.lines)} ${w.more}`), bin(`지우고 고친 ${n(w.cut)}줄`, w.less)];
}
const crumple = (r, R) => { const g = new THREE.IcosahedronGeometry(r, 1), P = g.attributes.position, m = new Map(); for (let i = 0; i < P.count; i++) { const key = [P.getX(i), P.getY(i), P.getZ(i)].map((v) => v.toFixed(4)).join(); if (!m.has(key)) m.set(key, 0.78 + R() * 0.36); const k = m.get(key); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); } g.computeVertexNormals(); return g; };
export function papers(g, k) {
  const w = WORK[k], { p: [PX, PZ], b: [BX, BZ], ry, sg } = pos(k), R = seeded(900 + k), cols = [0xfffaf0, 0xf6efdf, 0xfdf6e6], wd = M(WOOD);
  if (w.lines) { // 나무 깔판 + 종이 묶음(500장마다 끈) + 맨 위 코드 한 장
    const p = group(g, PX, 0, PZ, ry), W = 0.46, D = 0.6; for (const x of [-0.2, 0, 0.2]) box(p, 0.07, 0.06, 0.72, wd, x, 0.03, 0, 0.005); for (let i = 0; i < 5; i++) box(p, 0.58, 0.025, 0.11, wd, 0, 0.072, -0.29 + i * 0.145, 0.005);
    let y = 0.086; const H = high(w.lines), c = Math.max(1, Math.round(H / 0.15)), h = H / c; for (let i = 0; i < c; i++) { const b = group(p, (R() - 0.5) * 0.03, y, (R() - 0.5) * 0.03, (R() - 0.5) * 0.16); const q = Math.max(1, Math.round(h / 0.018)); for (let j = 0; j < q; j++) box(b, W + (R() - 0.5) * 0.018, h / q, D + (R() - 0.5) * 0.018, M(cols[(i + j * 2) % 3]), (R() - 0.5) * 0.008, (j + 0.5) * (h / q), 0); if (c > 1) { const s = M(0xc08a52); box(b, W + 0.024, h + 0.004, 0.014, s, 0, h / 2, 0); box(b, 0.014, h + 0.004, D + 0.024, s, 0, h / 2, 0); } y += h; }
    const t = board(p, W * 0.96, D * 0.96, 0, y + 0.006, 0, (x, a, b) => { x.fillStyle = '#fffdf6'; x.fillRect(0, 0, a, b); const C = ['#b8653c', '#4a78a8', '#5f8f5a', '#6b6070']; for (let i = 0; i < 24; i++) { let X = a * (0.08 + [0, 1, 2, 1][(i * 7) % 4] * 0.06); for (let j = 0; j < 3; j++) { const l = a * (0.06 + R() * 0.16); x.fillStyle = C[(i + j) % 4]; x.fillRect(X, b * (0.05 + i * 0.038), l, b * 0.013); X += l + a * 0.025; } } }, { px: 256 }); t.rotation.x = -Math.PI / 2; t.rotation.z = 0.05;
    const s = group(g, sg[0], 0, sg[1], sg[2]); box(s, 0.05, 0.05, 0.18, wd, 0, 0.025, 0); tag(s, `${n(w.lines)}줄`, 0, 0.16, 0, 0.44);
  }
  const b = group(g, BX, 0, BZ), m = M(0x8d9298, { metalness: 0.35, side: THREE.DoubleSide }); const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.195, 0.32, 22, 1, true), m); wall.position.y = 0.16; wall.castShadow = true; b.add(wall); cyl(b, 0.195, 0.195, 0.02, m, 0, 0.01, 0, 22); const rim = new THREE.Mesh(new THREE.TorusGeometry(0.237, 0.012, 6, 24), m); rim.rotation.x = Math.PI / 2; rim.position.y = 0.32; b.add(rim);
  const N = w.cut ? Math.min(150, Math.round(w.cut / 1000)) : Math.round(w.ideas / 10), geo = [0, 1, 2, 3].map(() => crumple(0.066, R)), put = (i, x, y, z) => { const o = new THREE.Mesh(geo[i % 4], M(cols[i % 3], { flatShading: true })); o.position.set(x, y, z); o.rotation.set(R() * 6, R() * 6, R() * 6); o.castShadow = o.receiveShadow = true; g.add(o); };
  const full = Math.min(N, 20); for (let i = 0; i < full; i++) { const lay = Math.floor(i / 7), a = (i % 7) * 1.047 + lay * 0.5, r = i % 7 === 6 ? 0 : 0.11 + lay * 0.012; put(i, BX + Math.cos(a) * r, 0.09 + lay * 0.115, BZ + Math.sin(a) * r); } // 바구니 속(넘치면 수북이)
  for (let i = full; i < N; i++) { const a = Math.PI * (0.78 + R() * 0.98), r = 0.3 + R() * 0.42; put(i, BX + Math.cos(a) * r, 0.055, Math.min(3.9, BZ + Math.sin(a) * r * 0.75)); } // 바닥에 굴러 나온 것
}
