// 🏒 얼음 호수 퍽 규칙 (docs/dev/village.md 23장 3단계) — 화면(three) 없음 · 모두의 화면에서 같은 계산
//  치는 키 없음: 몸이 닿으면 '닿은 방향 + 내가 달리던 쪽'으로, 내 속도만큼 세게 날아감
import { LAKE_R } from './map.js';

export const PUCK = {
  r: 0.32, body: 0.44, // 퍽·몸 반지름 m
  elastic: 0.55, // 부딪힐 때 튕기는 정도 (1 = 고무공)
  punch: 0.45, // 달려온 속도의 이만큼을 덤으로 → 7m/초로 정면 = 약 14m/초, 천천히(2) = 약 4
  lead: 0.35, // 덤을 주는 쪽: 0 = 닿은 방향만, 1 = 달리던 쪽만
  max: 18, slow: 2.2, rub: 0.35, // 최고 m/초 · 이 초마다 1/e로 느려짐 · 얼음 긁힘 m/초²
  wall: 0.72, edge: LAKE_R - 1.1, // 벽에 튕기는 정도 · 호수 끝(몸이 뒤로 돌아 들어갈 틈을 남김)
  start: [0, 11],
};
export const GOAL = { x: 11, z: 11, half: 1.6, deep: 1.1, h: 1.35 }; // 양쪽 골대(±x) · 입구 반폭 · 깊이 · 높이 (spots.js도 이 숫자로 지음)
const ROUND = [[0, 0, 3.2], [-7, -9.5, 0.4], [-4.4, -11.6, 0.4], [6.4, -10.6, 0.4], [9.2, -8.2, 0.4]]; // 얼음 조각 · 펭귄
const { half: H, deep: D } = GOAL, WALLS = [[-H, 0, -H, -D], [H, 0, H, -D], [-H, -D, H, -D]]; // 골대 옆·뒤 [옆, 앞뒤 …] (골대 안쪽 = −)
export const STEP = 1 / 120;

const bounce = (p, nx, nz, k) => { const v = p.vx * nx + p.vz * nz; if (v < 0) { p.vx -= (1 + k) * v * nx; p.vz -= (1 + k) * v * nz; return -v; } return 0; };
// 한 칸(1/120초) 굴림 → { wall: 부딪힌 세기, goal: 0 | 1(동쪽) | -1(서쪽) }
export function stepPuck(p) {
  const res = { wall: 0, goal: 0 };
  const sp = Math.hypot(p.vx, p.vz);
  if (sp < 0.08) { p.vx = p.vz = 0; return res; }
  const k = Math.max(0, Math.exp(-STEP / PUCK.slow) - (PUCK.rub * STEP) / sp);
  p.vx *= k; p.vz *= k; p.x += p.vx * STEP; p.z += p.vz * STEP;
  const side = Math.sign(p.x) || 1, inside = () => { const f = GOAL.x - side * p.x; return f < -0.12 && f > -D && Math.abs(p.z - GOAL.z) < H; }; // f = 골대 입구에서 앞으로
  for (const [ax, af, bx, bf] of WALLS) { // 골대 그물 (안에서도 밖에서도 튕김)
    const l = p.z - GOAL.z, f = GOAL.x - side * p.x, ux = bx - ax, uf = bf - af, t = Math.max(0, Math.min(1, ((l - ax) * ux + (f - af) * uf) / (ux * ux + uf * uf)));
    const dl = l - ax - ux * t, df = f - af - uf * t, d = Math.hypot(dl, df), R = PUCK.r + 0.05;
    if (d < R && d > 1e-6) { const nx = (-side * df) / d, nz = dl / d; p.x += nx * (R - d); p.z += nz * (R - d); res.wall = Math.max(res.wall, bounce(p, nx, nz, inside() ? 0.15 : PUCK.wall)); }
  }
  if (inside()) res.goal = side;
  keepIn(p, res);
  return res;
}
// 호수 끝·조각·펭귄 밖으로
export function keepIn(p, res = { wall: 0 }) {
  for (const [x, z, r] of ROUND) { const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz) || 1e-6, R = r + PUCK.r; if (d < R) { p.x = x + (dx / d) * R; p.z = z + (dz / d) * R; res.wall = Math.max(res.wall, bounce(p, dx / d, dz / d, PUCK.wall)); } }
  const r = Math.hypot(p.x, p.z);
  if (r > PUCK.edge) { const nx = -p.x / r, nz = -p.z / r; p.x = -nx * PUCK.edge; p.z = -nz * PUCK.edge; res.wall = Math.max(res.wall, bounce(p, nx, nz, PUCK.wall)); }
}
// 몸(x, z, 속도 v)이 퍽에 닿았나 → 친 세기(m/초) | 0
export function hitPuck(p, x, z, v) {
  let nx = p.x - x, nz = p.z - z; const d = Math.hypot(nx, nz), R = PUCK.r + PUCK.body;
  if (d >= R) return 0;
  const sp = Math.hypot(...v);
  if (d < 1e-3) { if (!sp) return 0; nx = v[0] / sp; nz = v[1] / sp; } else { nx /= d; nz /= d; }
  const rel = (p.vx - v[0]) * nx + (p.vz - v[1]) * nz;
  if (rel > -0.05) return 0; // 이미 멀어지는 중
  p.x = x + nx * R; p.z = z + nz * R;
  p.vx -= (1 + PUCK.elastic) * rel * nx; p.vz -= (1 + PUCK.elastic) * rel * nz;
  const run = Math.max(0, v[0] * nx + v[1] * nz);
  if (run > 0.3) { let ax = nx * (1 - PUCK.lead) + (v[0] / sp) * PUCK.lead, az = nz * (1 - PUCK.lead) + (v[1] / sp) * PUCK.lead; const L = Math.hypot(ax, az); p.vx += (ax / L) * run * PUCK.punch; p.vz += (az / L) * run * PUCK.punch; }
  const s = Math.hypot(p.vx, p.vz); if (s > PUCK.max) { p.vx *= PUCK.max / s; p.vz *= PUCK.max / s; }
  keepIn(p);
  return -rel;
}

const cm = (v) => Math.round(v * 100), int = (n, max) => Number.isInteger(n) && Math.abs(n) <= max;
export const packPuck = (p) => ({ x: cm(p.x), z: cm(p.z), v: [cm(p.vx), cm(p.vz)] });
export function cleanPuck(m) {
  if (!int(m.n, 1e9) || m.n < 0 || !int(m.x, LAKE_R * 100) || !int(m.z, LAKE_R * 100) || !Array.isArray(m.v) || m.v.length !== 2 || !m.v.every((n) => int(n, PUCK.max * 100 + 5))) return null;
  return { n: m.n, x: m.x / 100, z: m.z / 100, vx: m.v[0] / 100, vz: m.v[1] / 100, goal: m.g === 1 || m.g === -1 ? m.g : 0, speed: int(m.s, 2000) ? Math.abs(m.s) / 100 : 0, by: typeof m.by === 'string' && m.by.length <= 64 ? m.by : null };
}
// 누구 소식을 따를까: 친 횟수가 많은 쪽 → 같으면 골 → 그래도 같으면 id가 작은 쪽 (모두 같은 답)
export const newer = (a, b) => a.n !== b.n ? a.n > b.n : !!a.goal !== !!b.goal ? !!a.goal : a.by !== b.by && String(a.by) < String(b.by);
