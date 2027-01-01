// 📦 잠입 낚시 — 시야를 막는 것 (docs/dev/stealth-fishing.md 2장). three 없음, 같은 입력 → 같은 답
// 부채꼴 빛이 닿는 곳 = 경비가 보는 곳. 막는 것: 건물·나무·땅 높이(절벽 위 ↔ 선착장은 계단으로만)·물. 낮은 것(덤불·탁구대·화분)은 낮은 것(상자)만 가림
import { PLAZA } from '../../arena-plaza.js';
import { shoreAt } from '../island/ground.js';
import { FOUNTAIN, PLANTERS } from '../../campusLayout.js';
import { SEASON_XMAS } from '../../xmas/flag.js';

const EYE = 1.35, STEP = 0.5;
let full = null, low = null, props = null;
function build() {
  full = [...PLAZA.shops.map((s) => s.rect), ...PLAZA.camBlocks.filter((o) => (o.y0 ?? 0) < 1)]; low = []; // 공중에 뜬 본관은 뺌
  for (const o of PLAZA.isle?.solids || []) { // build.js: 침엽수·눈사람 0.6 · 큰 나무 줄기 0.36 · 덤불은 그 밖 · 가로등·랜턴은 가늘어서 안 가림
    if (o.pile) full.push({ x: o.x, z: o.z, r: o.r, h: o.h }); else if (o.r === 0.6) full.push({ x: o.x, z: o.z, r: 0.8 }); else if (o.r === 0.36) full.push({ x: o.x, z: o.z, r: 0.36 }); else if (o.r > 0.3) low.push({ x: o.x, z: o.z, r: o.r + 0.1 });
  }
  (SEASON_XMAS ? full : low).push({ x: FOUNTAIN[0], z: FOUNTAIN[1], r: SEASON_XMAS ? 2.4 : 3.6 });
  for (const [x, z] of PLANTERS) low.push({ x, z, r: 0.85 });
  for (const T of [...PLAZA.tables, PLAZA.kim]) low.push({ x: 0, z: 0, yaw: 0, ...T.rect });
  for (const o of [...full, ...low]) if (o.r == null) { o.yaw ||= 0; const cx = (o.x0 + o.x1) / 2, cz = (o.z0 + o.z1) / 2, c = Math.cos(o.yaw), s = Math.sin(o.yaw); o._x = o.x + cx * c + cz * s; o._z = o.z - cx * s + cz * c; o._r = Math.hypot(o.x1 - o.x0, o.z1 - o.z0) / 2; } else { o._x = o.x; o._z = o.z; o._r = o.r; }
}
/* 점 p 둘레 R 안의 가리는 것만 */
export function around(p, R) {
  if (!full) build(); const f = (o) => Math.hypot(o._x - p[0], o._z - p[1]) < R + o._r;
  return { full: full.filter(f), low: low.filter(f) };
}
// 선분 a→b(길이 1로 봄)가 처음 닿는 자리 0~1 (안 닿으면 1)
function hit(o, ax, az, dx, dz) {
  if (o.r != null) {
    const fx = ax - o.x, fz = az - o.z, A = dx * dx + dz * dz, B = fx * dx + fz * dz, C = fx * fx + fz * fz - o.r * o.r; if (C <= 0) return 1; // 그 안에 서 있으면 봐줌
    const D = B * B - A * C; if (D < 0) return 1; const t = (-B - Math.sqrt(D)) / A; return t >= 0 && t < 1 ? t : 1;
  }
  const c = Math.cos(o.yaw), s = Math.sin(o.yaw), px = ax - o.x, pz = az - o.z, lx = px * c - pz * s, lz = px * s + pz * c, vx = dx * c - dz * s, vz = dx * s + dz * c;
  let t0 = 0, t1 = 1; for (const [p, v, lo, hi] of [[lx, vx, o.x0, o.x1], [lz, vz, o.z0, o.z1]]) { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return 1; continue; } let u = (lo - p) / v, w = (hi - p) / v; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); if (t0 > t1) return 1; }
  return t0 > 0 ? t0 : 1;
}
/* 땅 높이·물가 거리를 처음 물어본 칸부터 적어 둠 (안 변하는 값). 칸 가운데에서 잼 */
const Q = 4, N = 640, O = -80, yT = new Float32Array(N * N).fill(NaN), dT = new Float32Array(N * N).fill(NaN), shoreD = (x, z) => shoreAt(x, z).d;
const memo = (T, f) => (x, z) => { const i = ((x - O) * Q) | 0, j = ((z - O) * Q) | 0; if (i < 0 || j < 0 || i >= N || j >= N) return f(x, z); const k = j * N + i, v = T[k]; return v === v ? v : (T[k] = f(O + (i + 0.5) / Q, O + (j + 0.5) / Q)); };
const landY = memo(yT, (x, z) => PLAZA.heightAt(x, z)), landD = memo(dT, shoreD);
/* a에서 yaw 쪽으로 R까지 보이는 거리 (m). top = 거기 있는 것의 키: 낮은 것도 따질지, 땅에 가리는지 */
export function reach(near, a, yaw, R, isLow = false, quick = false) { // quick = 바닥 빛 그리기용: 땅은 0.25m 칸에 적어 둔 값으로 (들키는 판정은 늘 정확한 값)
  const H = quick ? landY : PLAZA.heightAt, D = quick ? landD : shoreD;
  const dx = -Math.sin(yaw) * R, dz = -Math.cos(yaw) * R; let t = 1;
  for (const o of near.full) t = Math.min(t, hit(o, a[0], a[1], dx, dz)); if (isLow) for (const o of near.low) t = Math.min(t, hit(o, a[0], a[1], dx, dz));
  const y0 = PLAZA.heightAt(a[0], a[1]), n = Math.ceil((R * t) / STEP);
  for (let i = 1; i <= n; i++) { const f = Math.min(t, (i * STEP) / R), x = a[0] + dx * f, z = a[1] + dz * f, y = H(x, z); if (near.calm && z > near.calm || y > y0 + EYE || y < y0 - 1.7 && !arch(x, z) || (z > 39) !== (a[1] > 39) && !stairs(x, z) || z < 38.5 && D(x, z) < 0.2 && !arch(x, z)) return Math.max(0, f * R - STEP / 2); }
  return R * t;
}
/* 벽·나무·의자·탁구대 옆인가 (m 안) = 상자가 있어도 이상하지 않은 자리. 가로등처럼 가는 것은 안 침 */
export function beside(x, z, m) {
  if (!full) build(); props ||= [...full, ...low, ...PLAZA.blocks.filter((o) => o.r == null), ...(PLAZA.isle?.solids || []).filter((o) => o.r == null)].map((o) => ({ ...o, yaw: o.yaw || 0 }));
  return props.some((o) => { if (o.r != null) return Math.hypot(x - o.x, z - o.z) < o.r + m; const c = Math.cos(o.yaw), s = Math.sin(o.yaw), px = x - (o.x || 0), pz = z - (o.z || 0), lx = px * c - pz * s, lz = px * s + pz * c, ex = Math.max(o.x0 - lx, lx - o.x1), ez = Math.max(o.z0 - lz, lz - o.z1), d = Math.hypot(Math.max(0, ex), Math.max(0, ez)); return d > 0 && d < m; });
}
/* 카메라와 나 사이에서 화면을 가리는 나무·눈사람 (plazaView setLock의 obs) */
export const camBlocks = () => { if (!full) build(); return full.filter((o) => o.r != null).map((o) => ({ x: o.x, z: o.z, r: o.r, y1: PLAZA.heightAt(o.x, o.z) + (o.h || 3) })); };
/* 물이 가장 가까운 쪽 */
export const waterYaw = (at) => { let best = 9, yaw = 0; for (let i = 0; i < 24; i++) { const a = (i / 24) * 2 * Math.PI, d = shoreAt(at[0] - Math.sin(a) * 3, at[1] - Math.cos(a) * 3).d; if (d < best) { best = d; yaw = a; } } return yaw; };
const stairs = (x, z) => PLAZA.stairs.some((s) => x > s.x0 && x < s.x1 && z > s.z0 - 0.5 && z < s.z1 + 1), arch = (x, z) => Math.abs(x - 46) < 2.8 && z > -15.5 && z < 4;
