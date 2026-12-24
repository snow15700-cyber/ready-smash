// 💥 마을에서 차가 부딪힘 (docs/dev/village.md 26-15) — three 없음, 점검: node src/games/village/checkDrive.mjs
//  차끼리: 직접 운전 중인 차끼리만 '콩' 하고 밀림. 저마다 자기 차를 밀고, 내 화면 속 남의 차도 같이 밀어 둠(다음 소식이 올 때까지, 0.7초 안에 안 오면 되돌림 — 그 사람 화면에선 안 부딪힌 것) → 새 소식 종류 없음 ('cr'이 조금 늘 뿐)
//   · 통과: 세워 둔 차 · 저절로 가는 차 · 다리·차고 앞 · 1초 넘게 붙어 있음(길 막기 장난 방지)
//  사람: 닿았는지는 운전자 화면만 정함(❄️ 눈싸움·🏒 퍽과 같은 까닭) → 'ch' { y: 맞은 사람, d: 날아가는 각 ×100, p: 세기 ×100 } 1건 → 모두 눈덩이 맞은 동작(xmas/snowball.js knock)
//   · 자리는 그대로(보기만 날아갔다 돌아옴) · 한 사람은 3초에 한 번만 · 천천히 가는 차는 통과
//  차 q = { x, z(가운데), yaw, v, half, front, back(가운데 ~ 앞·뒤 끝) } (m)
export const BUMP = { soft: 0.35, push: 7, stuck: 1, end: 76 }; // 튕기는 정도(0 = 그냥 섬) · 밀리는 빠르기 m/초 · 이만큼(초) 붙어 있으면 통과 · 여기(다리) 넘으면 통과 z
export const HIT = { min: 2, down: 6, rest: 3000, fly: 2.1, body: 0.28, stun: 1, far: 14 }; // 이보다 느리면 통과 m/초 · 이보다 빠르면 넘어짐 · 다시 치일 수 있을 때까지 ms · 날아가 보이는 m · 사람 반지름 · 못 걷는 초 · 이보다 먼 소식은 안 믿음 m
const fwd = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const discs = (q) => { const f = fwd(q.yaw), a = q.half - q.back, b = q.front - q.half; return [a, (a + b) / 2, b].map((k) => [q.x + f[0] * k, q.z + f[1] * k]); }; // 차 = 동그라미 셋
// 두 차가 겹침 → { depth, nx, nz(b → a 쪽) } | null
export function touch(a, b) {
  if (Math.hypot(a.x - b.x, a.z - b.z) > a.front + a.back + b.front + b.back) return null;
  let depth = 0, nx = 0, nz = 0;
  for (const p of discs(a)) for (const q of discs(b)) { const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz) || 1e-3, g = a.half + b.half - d; if (g > depth) { depth = g; nx = dx / d; nz = dz / d; } }
  return depth ? { depth, nx, nz } : null;
}
// 겹친 두 차 → { hit(부딪힌 세기 m/초), a·b: { dx, dz, v } } (둘이 반씩 나눔)
export function knockCars(a, b, t, dt) {
  const f = fwd(a.yaw), g = fwd(b.yaw), vn = (f[0] * a.v - g[0] * b.v) * t.nx + (f[1] * a.v - g[1] * b.v) * t.nz, hit = Math.max(0, -vn), dv = ((1 + BUMP.soft) / 2) * hit, m = Math.min(t.depth / 2, BUMP.push * dt);
  return { hit, a: { dx: t.nx * m, dz: t.nz * m, v: a.v + dv * (t.nx * f[0] + t.nz * f[1]) }, b: { dx: -t.nx * m, dz: -t.nz * m, v: b.v - dv * (t.nx * g[0] + t.nz * g[1]) } };
}
// 차가 가는 쪽 끝에 사람이 닿음 → { yaw(날아가는 쪽), p(세기 0~1) } | null
export function hitPerson(q, x, z, dt = 0) { // dt = 지난 장면에서 지금까지 초 (느린 PC에서 한 번에 건너뛴 만큼 뒤도 봄)
  const sp = Math.abs(q.v); if (sp < HIT.min) return null;
  const f = fwd(q.yaw), s = Math.sign(q.v), dx = x - q.x, dz = z - q.z, along = (dx * f[0] + dz * f[1]) * s, side = dx * -f[1] + dz * f[0], end = s > 0 ? q.front : q.back; // side = 오른쪽 +
  if (Math.abs(side) > q.half + HIT.body || along > end + HIT.body || along < end - 1.1 - sp * dt) return null; // 옆구리에 닿은 것은 통과
  const o = side < 0 ? -1 : 1, ax = f[0] * s * 0.55 - f[1] * o, az = f[1] * s * 0.55 + f[0] * o; // 비스듬히 옆으로 (바로 앞으로 날리면 차가 밟고 감)
  return { yaw: Math.atan2(-ax, -az), p: sp >= HIT.down ? 1 : 0.3 + (0.5 * (sp - HIT.min)) / (HIT.down - HIT.min) };
}
export const packHit = (id, h) => ({ k: 'ch', y: id, d: Math.round(h.yaw * 100), p: Math.round(h.p * 100) });
export function cleanHit(m) {
  const int = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
  return m && typeof m.y === 'string' && m.y.length > 0 && m.y.length <= 64 && int(m.d, -315, 315) && int(m.p, 0, 100) ? { id: m.y, yaw: m.d / 100, p: m.p / 100 } : null;
}

/* o = { cars() → [{ id, q, push(dx, dz, v) }] 부딪힐 수 있는 남의 차, people() → [{ id, x, z }] 치일 수 있는 사람, onHit(id, { yaw, p }) 내 차에 치임 } */
export function createBumper(o) {
  const held = new Map(), last = new Map(); // 차 id → { t: 붙어 있던 초, free: 통과 중 } · 사람 id → 마지막으로 치인 때
  const ready = (id, now) => now - (last.get(id) ?? -1e9) >= HIT.rest;
  return {
    // 내 차 q(직접 운전 중) → { dx, dz, v, hit } | null
    cars(q, dt) {
      if (q.z > BUMP.end) { held.clear(); return null; }
      let out = null; const seen = new Set();
      for (const c of o.cars()) {
        const now = out ? { ...q, x: q.x + out.dx, z: q.z + out.dz, v: out.v } : q; let me = now, t = null;
        if (c.q.z <= BUMP.end) { // 빠르거나 느린 PC면 한 장면에 차 길이만큼 건너뛰므로 사이사이도 봄 (s = 지난 장면부터 초)
          const f = fwd(now.yaw), g = fwd(c.q.yaw), n = clamp(Math.ceil(((Math.abs(now.v) + Math.abs(c.q.v)) * dt) / 0.6), 1, 10);
          for (let i = 1; i <= n && !t; i++) { const s = (dt * i) / n, b = (s - dt) * now.v; me = { ...now, x: now.x + f[0] * b, z: now.z + f[1] * b }; t = touch(me, n > 1 ? { ...c.q, x: c.q.x + g[0] * c.q.v * s, z: c.q.z + g[1] * c.q.v * s } : c.q); }
        }
        if (!t) continue;
        seen.add(c.id); let h = held.get(c.id); if (!h) held.set(c.id, h = { t: 0 }); h.gap = 0;
        if ((h.t += dt) > BUMP.stuck) h.free = true; if (h.free) continue;
        const k = knockCars(me, c.q, t, dt); c.push(k.b.dx, k.b.dz, k.b.v);
        out = { dx: me.x - q.x + k.a.dx, dz: me.z - q.z + k.a.dz, v: k.a.v, hit: Math.max(out?.hit || 0, k.hit) };
      }
      for (const [id, h] of held) if (!seen.has(id) && (h.gap = (h.gap || 0) + dt) > 0.4) held.delete(id); // 0.4초 떨어져 있어야 다시 셈
      return out;
    },
    people(q, now, dt = 0) { for (const f of o.people()) { if (!ready(f.id, now)) continue; const h = hitPerson(q, f.x, f.z, dt); if (h) { last.set(f.id, now); o.onHit(f.id, h); } } },
    take(id, now) { if (!ready(id, now)) return false; last.set(id, now); return true; }, // 남이 알려 준 것도 3초에 한 번만
  };
}
