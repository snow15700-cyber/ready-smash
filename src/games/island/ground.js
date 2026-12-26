// 새 광장 섬 — 서는 높이·물가까지 거리를 빨리 묻는 표 (three 없음, docs/dev/plaza/redesign.md)
// 물가 거리는 계산이 무거워서 1m 칸으로 한 번만 재 두고 사이는 이어서 씀 (매 프레임 사람·카메라마다 물어봄)
import { LAYOUT as L, SEA } from './layouts.js';
import { makeLand } from './shape.js';

export const BOX = { x0: -72, z0: -72, n: 145 }; // 1m 칸 표의 자리
let land = null, D = null, W = null;
function table() {
  land = makeLand(L); const n = BOX.n; D = new Float32Array(n * n); W = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const q = land.near(BOX.x0 + i, BOX.z0 + j); D[j * n + i] = q.d; W[j * n + i] = q.w; }
}
const Q = { d: 0, w: 0 };
/* 물가까지 거리 d (안쪽 +) · 물가 종류 w */
export function shoreAt(x, z) {
  if (!D) table(); const n = BOX.n, u = Math.max(0, Math.min(n - 1.001, x - BOX.x0)), v = Math.max(0, Math.min(n - 1.001, z - BOX.z0)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i;
  const mix = (T) => (T[k] * (1 - a) + T[k + 1] * a) * (1 - b) + (T[k + n] * (1 - a) + T[k + n + 1] * a) * b;
  Q.d = mix(D); Q.w = mix(W); return Q;
}
const on = (s, x) => Math.abs(x - s.a[0]) < s.w / 2;
/* 언덕 돌계단·아치 다리 위 높이 (아니면 null) */
export function stepY(x, z) {
  for (const s of L.stairs) if (on(s, x) && z < s.a[1] && z > s.b[1]) return s.a[2] + ((s.b[2] - s.a[2]) * (s.a[1] - z)) / (s.a[1] - s.b[1]) + 0.12;
  const A = L.arch; if (on(A, x) && z < A.a[1] && z > A.b[1]) return 1.5 * Math.sin((Math.PI * (A.a[1] - z)) / (A.a[1] - A.b[1])) + 0.12;
  return null;
}
export const onArch = (x, z, m = 0) => Math.abs(x - L.arch.a[0]) < L.arch.w / 2 - m && z < L.arch.a[1] + 1 && z > L.arch.b[1] - 1;
/* 땅 위에 서는 높이 (선착장·연못 다리는 campusLayout.js heightAt이 먼저 봄) */
export function groundY(x, z) {
  const s = stepY(x, z); if (s != null) return s;
  const q = shoreAt(x, z); return q.d < 0 ? SEA : land.heightAt(x, z, q) + 0.09; // 길·돌바닥 두께만큼 위
}
export const wet = (x, z) => { const q = shoreAt(x, z); return q.d < 1.1 || land.heightAt(x, z, q) < SEA + 0.4; }; // 물가 (못 서는 곳)
