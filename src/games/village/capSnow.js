// ❄️ 겨울 마을 — 도톰한 눈 모양 (docs/dev/village.md 32장 4단계). 새 표면(vskin.js)일 때만, ?skin=0 이면 예전 납작한 판
// 모두 모양 모으는 통(build.js Pile)에 들어가 한 덩어리로 합쳐짐 → 그리기 횟수 그대로. 보기만 다름(걷기·막기와 상관없음)
import * as THREE from 'three';

const { sin, cos, PI, max, min, sqrt, round, abs } = Math;
const wob = (s, k) => sin(s * 2.1 + k) * 0.5 + sin(s * 4.7 + k * 2.3) * 0.3 + sin(s * 9.3 + k * 1.7) * 0.2; // −1~1
let kk = 0; const next = () => (kk = (kk * 1.37 + 0.73) % 6.28); // 눈마다 다른 물결 (지을 때마다 같은 차례)
export const resetSnow = () => { kk = 0; };
function geo(pos, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; }
const sheet = (pos, idx, nx, nz) => { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, q, q + 1, p + 1); } };

/* 얇은 흰 상자를 둥근 눈 베개로 바꿀지: 두께 7~35cm · 폭 14cm 넘는 것만 (골대 그물·탁구대 줄은 그대로) */
export const isCap = (w, h, d, c) => c === 0xffffff && h >= 0.07 && h <= 0.36 && w >= 0.14 && d >= 0.14;
/* 상자(w×h×d, 가운데 원점)와 같은 자리에 얹히는 눈 베개 */
export function pillow(w, h, d) {
  const long = w >= d, L = max(w, d), S = min(w, d), k = next(), H = max(0.1, h * 1.35), e = min(S * 0.42, 0.2), y0 = -h / 2, n = max(1, min(14, round((L - 2 * e) / 0.7)));
  const ts = [[-L / 2, 0], [-L / 2 + e * 0.35, 0.72], [-L / 2 + e, 1]]; for (let i = 1; i < n; i++) ts.push([-L / 2 + e + ((L - 2 * e) * i) / n, 1]); ts.push([L / 2 - e, 1], [L / 2 - e * 0.35, 0.72], [L / 2, 0]);
  const pos = [], idx = [], N = 6, M = ts.length;
  for (const [t, f] of ts) {
    const a = wob(t, k), b = wob(t * 1.3 + 5, k + 3), hh = H * (1 + a * 0.18) * (0.12 + 0.88 * f), hw = S / 2 - (1 - f) * e * 0.55, o = 0.03 + b * 0.025, dr = 0.02 + max(0, b) * 0.05;
    for (const [u, y] of [[-hw - o, -dr], [-hw - o, hh * 0.42], [-hw + e * 0.55, hh * 0.93], [0, hh], [hw - e * 0.55, hh * 0.93], [hw + o, hh * 0.42], [hw + o, -dr]]) pos.push(...(long ? [t, y0 + y, u] : [-u, y0 + y, t]));
  }
  for (let i = 0; i < M - 1; i++) for (let j = 0; j < N; j++) { const p = i * (N + 1) + j, q = p + N + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  return geo(pos, idx);
}
/* 등갓·기둥 위 둥근 모자 (밑 가운데 = 원점) */
export function cap(r, h, seg = 9) {
  const pos = [0, h, 0], idx = [], k = next(), R = [[0.45, 0.88], [0.84, 0.48], [1, 0.05], [0.95, -0.16]];
  R.forEach(([a, b], i) => { for (let j = 0; j < seg; j++) { const t = (j / seg) * PI * 2, q = 1 + 0.07 * sin(t * 2 + k) + 0.04 * sin(t * 3 + k * 2); pos.push(cos(t) * r * a * q, h * b * (i === 3 ? 1 + 0.7 * sin(t * 2 + k * 3) : 1), sin(t) * r * a * q); } });
  for (let j = 0; j < seg; j++) { idx.push(0, 1 + ((j + 1) % seg), 1 + j); for (let i = 0; i < 3; i++) { const a = 1 + i * seg + j, b = 1 + i * seg + ((j + 1) % seg); idx.push(a, b, a + seg, b, b + seg, a + seg); } }
  return geo(pos, idx);
}
/* 지붕 한 면을 덮는 눈 이불: 판 틀(x = 마루 따라, z0 = 마루 쪽 → z1 = 처마 쪽, y = 위). 처마 끝은 물결 · flat = 다른 지붕에 닿는 곧은 끝 */
export function quilt(x0, x1, z0, z1, { h = 0.24, flat = false, step = 0.8, bare = 0.28 } = {}) {
  const k = next(), R = 0.26, W = x1 - x0, n = max(2, round((W - 2 * R) / step)), xs = [0, R * 0.3, R]; for (let i = 1; i < n; i++) xs.push(R + ((W - 2 * R) * i) / n); xs.push(W - R, W - R * 0.3, W);
  const m = max(2, round((z1 - z0) / 1.1)), zs = []; for (let i = 0; i < m; i++) zs.push([i / m, 0]); zs.push([1, R], [1, R * 0.3], [1, 0]);
  const pos = [], idx = []; for (const [f, back] of zs) for (const u of xs) {
    const s = x0 + u, end = flat ? z1 : z1 - bare - 0.17 * wob(s * 0.8, k), z = back || f === 1 ? end - back : z0 + (end - R - z0) * f, e = min(u, W - u, flat ? 9 : end - z), q = 1 - min(1, max(0, e) / R);
    pos.push(s, h * sqrt(max(0, 1 - q * q)) * (1 + 0.16 * wob(s * 0.7 + z * 0.9, k + 2)) - (q >= 0.999 ? 0.02 : 0), z);
  }
  sheet(pos, idx, xs.length - 1, zs.length - 1); return geo(pos, idx);
}
/* 모임지붕 세모 면: z −L/2 = 꼭대기, +L/2 = 처마(반폭 hx) */
export function hipQuilt(hx, L, h = 0.24) {
  const k = next(), pos = [], idx = [], nx = 9, zs = [0, 0.3, 0.6, 0.86, 0.96, 1]; for (const f of zs) for (let i = 0; i <= nx; i++) {
    const t = (i / nx) * 2 - 1, end = L - 0.3 - 0.13 * wob(t * hx, k), v = end * f, w = (hx * v) / L + 0.03, q = 1 - min(1, (end - v) / 0.28); pos.push(t * w, h * sqrt(max(0, 1 - q * q)) * (1 + 0.12 * wob(t * w + v, k)) - (f === 1 ? 0.02 : 0), v - L / 2);
  }
  sheet(pos, idx, nx, zs.length - 1); return geo(pos, idx);
}
/* 벽에 기대 쌓인 눈: 벽 쪽이 높고 둥글게 내려와 땅에 닿음 (z 0 = 벽, base = 땅에서 벽 밑까지) */
export function bankSnow(L, h, d, base = 0) {
  const k = next(), n = max(4, min(12, round(L / 0.6))), pos = [], idx = [], m = 4; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) {
    const t = i / n, e = sqrt(max(0, 1 - abs(t * 2 - 1) ** 5)), a = wob(t * L, k), v = j / m; pos.push((t - 0.5) * L, (h + base) * e * (1 + 0.25 * a) * (0.5 + 0.5 * cos(PI * v)) * (1 - 0.12 * v) - (j === m ? 0.03 : 0), d * v * (0.55 + 0.45 * e) * (1 + 0.22 * wob(t * L * 1.2 + 4, k)));
  }
  sheet(pos, idx, n, m); return geo(pos, idx);
}
